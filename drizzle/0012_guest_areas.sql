-- Public handles never represent anonymous owners. creator_versions.uid
-- receives the digest of a random capability scoped to one area only.
-- Short-lived counters are independent of profiles, kits and analytics.
CREATE TABLE guest_limits (
  bucket TEXT PRIMARY KEY, expires INTEGER NOT NULL,
  attempts INTEGER NOT NULL, salt TEXT
);
--> statement-breakpoint
CREATE INDEX guest_limit_expiry ON guest_limits(expires);
--> statement-breakpoint
CREATE TABLE guest_volume (day INTEGER PRIMARY KEY, writes INTEGER NOT NULL, bytes INTEGER NOT NULL);
--> statement-breakpoint
-- Each accepted revision and its quota advance are in the same transaction.
-- A combined publication also rolls back the batch and reservation on failure.
CREATE TRIGGER guest_meter AFTER INSERT ON creator_versions WHEN substr(NEW.uid,1,7)=':guest:' BEGIN
  INSERT INTO guest_volume VALUES(NEW.created/86400000,1,length(CAST(NEW.body AS BLOB))+length(CAST(NEW.meta AS BLOB)))
    ON CONFLICT(day) DO UPDATE SET writes=writes+1, bytes=bytes+excluded.bytes;
  SELECT RAISE(ABORT,'guest capacity') WHERE EXISTS(
    SELECT 1 FROM guest_volume WHERE day=NEW.created/86400000 AND (writes>150 OR bytes>25165824)
  ) OR (SELECT SUM(bytes) FROM guest_volume)>100663296;
END;
--> statement-breakpoint
-- Hide the complete submission synchronously. Its footprint is still
-- protected for its owner. No bodies, histories or credits are removed.
CREATE TABLE creator_holds (id TEXT PRIMARY KEY, at INTEGER NOT NULL);
--> statement-breakpoint
CREATE TRIGGER hold_advance AFTER INSERT ON creator_holds BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER restore_advance AFTER DELETE ON creator_holds BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE VIEW playable_versions AS SELECT v.* FROM creator_current v
  LEFT JOIN city_parts t ON t.id=v.id
  LEFT JOIN creator_holds h ON h.id=COALESCE(t.batch,v.id)
  WHERE h.id IS NULL;
