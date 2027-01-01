-- Only an explicit signed-in hold locks units. Opening the map, saving a
-- ZIP or previewing a draft does not. Expired rows never protect geometry.
CREATE TABLE geographic_reservations (
  ref TEXT PRIMARY KEY, uid TEXT NOT NULL, expires INTEGER NOT NULL,
  block TEXT NOT NULL UNIQUE CHECK(length(block) BETWEEN 24 AND 21800)
);
--> statement-breakpoint
CREATE INDEX geographic_expiry ON geographic_reservations(expires);
--> statement-breakpoint
CREATE INDEX geographic_owner ON geographic_reservations(uid,expires);
--> statement-breakpoint
-- The map revision is the compare-and-swap fence shared with publication.
CREATE TRIGGER geographic_reservations_insert AFTER INSERT ON geographic_reservations BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER geographic_reservations_update AFTER UPDATE ON geographic_reservations BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER geographic_reservations_delete AFTER DELETE ON geographic_reservations BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER city_reservations_insert AFTER INSERT ON city_reservations BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER city_reservations_update AFTER UPDATE ON city_reservations BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER city_reservations_delete AFTER DELETE ON city_reservations BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
-- The authorization check and exact match precede the fenced insert. Consume
-- precisely that hold even if its owner elected to publish without credit.
CREATE TRIGGER consume_geographic_reservation AFTER INSERT ON creator_versions
WHEN NEW.rev=1 AND substr(json_extract(NEW.meta,'$.selection.block'),1,4)='ug1:' BEGIN
  DELETE FROM geographic_reservations WHERE block=json_extract(NEW.meta,'$.selection.block');
END;
--> statement-breakpoint
-- Anonymous, immutable map data only. No account, visitor, exact tapped
-- point, timestamp, uploaded geometry or personal name. A null guide pins
-- the approximate base grid. Never evict or update a shared seam.
CREATE TABLE geographic_guides (
  patch TEXT PRIMARY KEY CHECK(length(patch) BETWEEN 4 AND 18),
  guide TEXT NOT NULL CHECK(length(guide)<=1024)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE TABLE geographic_budget (
  id INTEGER PRIMARY KEY CHECK(id=1), window INTEGER NOT NULL,
  calls INTEGER NOT NULL, day INTEGER NOT NULL, total INTEGER NOT NULL
);
