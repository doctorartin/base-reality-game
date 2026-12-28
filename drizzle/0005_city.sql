-- Stable public links survive changes of handle. The authentication key never
-- leaves the Worker. Populate both existing and future ChatGPT profiles.
CREATE TABLE builder_cards (
  uid TEXT PRIMARY KEY, public_id TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL DEFAULT '', links TEXT NOT NULL DEFAULT '[]',
  original INTEGER UNIQUE CHECK(original IS NULL OR original=1)
);
--> statement-breakpoint
INSERT INTO builder_cards(uid,public_id) SELECT uid,lower(hex(randomblob(16))) FROM profiles;
--> statement-breakpoint
CREATE TRIGGER new_builder AFTER INSERT ON profiles BEGIN
  INSERT OR IGNORE INTO builder_cards(uid,public_id) VALUES(NEW.uid,lower(hex(randomblob(16))));
END;
--> statement-breakpoint
-- No draft content is stored. Renewal records validated chunk indices and a
-- fingerprint of the ordered footprint set. Expiry is enforced on every read
-- and write regardless of whether a cleanup job runs.
CREATE TABLE city_reservations (
  city TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL,
  plan TEXT NOT NULL DEFAULT '', progress TEXT NOT NULL DEFAULT '[]'
);
--> statement-breakpoint
CREATE TABLE city_builds (
  id TEXT PRIMARY KEY, city TEXT NOT NULL, scale TEXT NOT NULL CHECK(scale IN ('centre','district')),
  name TEXT NOT NULL, uid TEXT NOT NULL, created INTEGER NOT NULL, seq INTEGER NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX city_founder ON city_builds(city) WHERE scale='centre';
--> statement-breakpoint
CREATE INDEX city_credit ON city_builds(uid);
--> statement-breakpoint
-- The first statement of the atomic publication batch must fail closed if a
-- claim, another city build or an ordinary block won while validation ran.
CREATE TRIGGER city_publication BEFORE INSERT ON city_builds BEGIN
  SELECT RAISE(ABORT,'city map changed') WHERE NEW.seq<>(SELECT COALESCE(MAX(seq),0) FROM map_revision);
  SELECT RAISE(ABORT,'city reserved') WHERE NEW.scale='centre' AND EXISTS(
    SELECT 1 FROM city_reservations WHERE city=NEW.city AND uid<>NEW.uid AND expires>NEW.created
  );
END;
--> statement-breakpoint
CREATE TABLE city_parts (
  id TEXT PRIMARY KEY, batch TEXT NOT NULL REFERENCES city_builds(id), ordinal INTEGER NOT NULL, links TEXT NOT NULL,
  UNIQUE(batch,ordinal)
);
