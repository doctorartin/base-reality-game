-- Only a registered, authenticated profile can have a durable wallet.
CREATE TABLE play_wallet (
  uid TEXT PRIMARY KEY NOT NULL, revision INTEGER NOT NULL DEFAULT 0,
  cash INTEGER NOT NULL DEFAULT 0 CHECK(cash>=0), karma INTEGER NOT NULL DEFAULT 0,
  small TEXT, big TEXT, collected TEXT NOT NULL DEFAULT '[]',
  receipt TEXT NOT NULL DEFAULT '', updated INTEGER NOT NULL
);
--> statement-breakpoint
-- At most one unfinished run per player. Tickets do not appear in links.
CREATE TABLE play_attempt (
  owner TEXT PRIMARY KEY NOT NULL, ticket TEXT NOT NULL UNIQUE, course TEXT NOT NULL,
  fingerprint TEXT NOT NULL, started INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE play_best (
  owner TEXT NOT NULL, course TEXT NOT NULL, score INTEGER NOT NULL, share TEXT NOT NULL,
  finishes INTEGER NOT NULL, updated INTEGER NOT NULL, PRIMARY KEY(owner,course)
);
--> statement-breakpoint
CREATE TABLE play_result (
  share TEXT PRIMARY KEY NOT NULL, ticket TEXT NOT NULL UNIQUE, owner TEXT NOT NULL,
  course TEXT NOT NULL, route TEXT NOT NULL, city TEXT NOT NULL, place TEXT NOT NULL,
  version INTEGER NOT NULL, fingerprint TEXT NOT NULL, score INTEGER NOT NULL, elapsed INTEGER NOT NULL,
  first_win INTEGER NOT NULL, bonus INTEGER NOT NULL, reward INTEGER NOT NULL, finished INTEGER NOT NULL,
  browser TEXT NOT NULL
);
--> statement-breakpoint
-- Keep the first finish and first qualifying return. The day's last ping
-- moves as a session continues and cannot stand in for either timestamp.
CREATE TABLE play_cohort (
  browser TEXT PRIMARY KEY NOT NULL, first_finish INTEGER NOT NULL, returned INTEGER
);
--> statement-breakpoint
CREATE INDEX play_first ON play_cohort(first_finish);
--> statement-breakpoint
-- The one insert guarded by the live ticket consumes the attempt, records the
-- best and pays the registered wallet together. No guest cash is saved here.
CREATE TRIGGER play_paid AFTER INSERT ON play_result BEGIN
  DELETE FROM play_attempt WHERE owner=NEW.owner AND ticket=NEW.ticket;
  INSERT INTO play_cohort(browser,first_finish) VALUES(NEW.browser,NEW.finished)
    ON CONFLICT(browser) DO NOTHING;
  INSERT INTO play_best(owner,course,score,share,finishes,updated)
  VALUES(NEW.owner,NEW.course,NEW.score,NEW.share,1,NEW.finished)
  ON CONFLICT(owner,course) DO UPDATE SET
    score=MAX(score,NEW.score),share=CASE WHEN NEW.score>score THEN NEW.share ELSE share END,
    finishes=finishes+1,updated=NEW.finished;
  UPDATE play_wallet SET cash=cash+NEW.reward,revision=revision+1,receipt=NEW.share,updated=NEW.finished
    WHERE uid=NEW.owner;
END;
--> statement-breakpoint
CREATE TABLE play_arrival (
  share TEXT NOT NULL, visitor TEXT NOT NULL, moved INTEGER NOT NULL,
  PRIMARY KEY(share,visitor)
);
--> statement-breakpoint
CREATE INDEX play_history ON play_best(owner,updated);
--> statement-breakpoint
CREATE TRIGGER play_return_first AFTER INSERT ON activity WHEN NEW.kind='playing' BEGIN
  UPDATE play_cohort SET returned=NEW.last WHERE browser=substr(NEW.visitor,1,64)
    AND returned IS NULL AND NEW.last>=first_finish+86400000 AND NEW.last<first_finish+172800000;
END;
--> statement-breakpoint
CREATE TRIGGER play_return_more AFTER UPDATE OF last ON activity WHEN NEW.kind='playing' BEGIN
  UPDATE play_cohort SET returned=NEW.last WHERE browser=substr(NEW.visitor,1,64)
    AND returned IS NULL AND NEW.last>=first_finish+86400000 AND NEW.last<first_finish+172800000;
END;
