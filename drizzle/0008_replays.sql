-- Replay-only storage. No foreign keys or triggers on existing game tables.
-- Reserve 256 KiB for schema, root pages and indexes, 8 KiB per permit,
-- 24 KiB per session, then the rounded payload plus 8 KiB per part.
-- Final CHECKs also apply to concurrent admissions inside D1 transactions.
CREATE TABLE replay_meter (
  id INTEGER PRIMARY KEY CHECK(id=1),
  used INTEGER NOT NULL CHECK(used BETWEEN 262144 AND 100000000),
  day INTEGER NOT NULL, spent INTEGER NOT NULL CHECK(spent BETWEEN 0 AND 12000),
  slot INTEGER NOT NULL, burst INTEGER NOT NULL CHECK(burst BETWEEN 0 AND 1800)
);
--> statement-breakpoint
-- The code is a domain-separated digest of a random page nonce. Deletion
-- unlinks it and erases the proof immediately. Only the short-lived refusal
-- remains to absorb delayed or retried requests for the same page.
CREATE TABLE replay_permits (
  code TEXT PRIMARY KEY, issued INTEGER NOT NULL,
  session TEXT UNIQUE, proof TEXT,
  CHECK((session IS NULL)=(proof IS NULL))
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX replay_refusals ON replay_permits(issued) WHERE session IS NULL;
--> statement-breakpoint
-- A small, redacted row per granted journey, including grants with zero
-- received parts. Campaign tags stay in journey_runs. No browser key here.
CREATE TABLE replay_sessions (
  cursor INTEGER PRIMARY KEY,
  id TEXT NOT NULL UNIQUE, v INTEGER NOT NULL CHECK(v=1),
  prior TEXT, via TEXT CHECK(via IN ('preview','signin','saved')),
  release TEXT NOT NULL, platform TEXT NOT NULL, city TEXT NOT NULL, source TEXT NOT NULL,
  started INTEGER NOT NULL, updated INTEGER NOT NULL,
  part INTEGER NOT NULL DEFAULT 0 CHECK(part BETWEEN 0 AND 48),
  stages TEXT NOT NULL DEFAULT '' CHECK(length(stages)<=128),
  outline TEXT NOT NULL DEFAULT '{}' CHECK(length(outline)<=480),
  start INTEGER NOT NULL DEFAULT 0, end INTEGER NOT NULL DEFAULT 0,
  bytes INTEGER NOT NULL DEFAULT 0 CHECK(bytes BETWEEN 0 AND 512000),
  lost INTEGER NOT NULL DEFAULT 0, frames INTEGER NOT NULL DEFAULT 0, events INTEGER NOT NULL DEFAULT 0,
  summary TEXT NOT NULL DEFAULT '{}' CHECK(length(CAST(summary AS BLOB))<=8192),
  reserved INTEGER NOT NULL DEFAULT 24576 CHECK(reserved>=24576),
  CHECK((prior IS NULL)=(via IS NULL))
);
--> statement-breakpoint
CREATE INDEX replay_oldest ON replay_sessions(started);
--> statement-breakpoint
-- Only a direct, same-tab builder transition can consume a predecessor.
CREATE UNIQUE INDEX replay_next ON replay_sessions(prior) WHERE prior IS NOT NULL;
--> statement-breakpoint
-- Immutable, canonical gzip data. No user-supplied gzip headers or comments.
CREATE TABLE replay_chunks (
  session TEXT NOT NULL, part INTEGER NOT NULL CHECK(part BETWEEN 1 AND 48),
  fingerprint TEXT NOT NULL,
  data BLOB NOT NULL CHECK(length(data) BETWEEN 1 AND 32768),
  PRIMARY KEY(session,part)
) WITHOUT ROWID;
--> statement-breakpoint
-- Charges include eventual deletion, indexes and the metering writes.
-- Slots are UTC five-minute buckets. Never reset counters backwards.
CREATE TRIGGER replay_issue AFTER INSERT ON replay_permits BEGIN
  SELECT RAISE(ABORT,'missing replay meter') WHERE NOT EXISTS(SELECT 1 FROM replay_meter WHERE id=1);
  UPDATE replay_meter SET used=used+8192,
    spent=20+CASE WHEN day<NEW.issued/86400000 THEN 0 ELSE spent END,
    day=max(day,NEW.issued/86400000),
    burst=20+CASE WHEN slot<NEW.issued/300000 THEN 0 ELSE burst END,
    slot=max(slot,NEW.issued/300000)
    WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER replay_begin AFTER INSERT ON replay_sessions BEGIN
  SELECT RAISE(ABORT,'missing replay meter') WHERE NOT EXISTS(SELECT 1 FROM replay_meter WHERE id=1);
  UPDATE replay_meter SET used=used+NEW.reserved WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER replay_append AFTER UPDATE OF part ON replay_sessions BEGIN
  SELECT RAISE(ABORT,'missing replay meter') WHERE NOT EXISTS(SELECT 1 FROM replay_meter WHERE id=1);
  UPDATE replay_meter SET used=used+NEW.reserved-OLD.reserved,
    spent=6+CASE WHEN day<NEW.updated/86400000 THEN 0 ELSE spent END,
    day=max(day,NEW.updated/86400000),
    burst=6+CASE WHEN slot<NEW.updated/300000 THEN 0 ELSE burst END,
    slot=max(slot,NEW.updated/300000)
    WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER replay_remove AFTER DELETE ON replay_sessions BEGIN
  UPDATE replay_sessions SET prior=NULL,via=NULL WHERE prior=OLD.id;
  DELETE FROM replay_chunks WHERE session=OLD.id;
  UPDATE replay_permits SET proof=NULL,session=NULL WHERE session=OLD.id;
  UPDATE replay_meter SET used=used-OLD.reserved WHERE id=1;
END;
--> statement-breakpoint
CREATE TRIGGER replay_forget AFTER DELETE ON replay_permits BEGIN
  UPDATE replay_meter SET used=used-8192 WHERE id=1;
END;
