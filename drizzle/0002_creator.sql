-- The sequence guards every shared-map footprint, including pre-Push-5 claims.
-- An insert succeeds only while the geometry snapshot that passed is current.
CREATE TABLE map_revision (id INTEGER PRIMARY KEY CHECK(id=1), seq INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE creator_kits (
  visitor TEXT NOT NULL, selection TEXT NOT NULL, category TEXT NOT NULL, footprint TEXT NOT NULL,
  issued INTEGER NOT NULL, downloaded INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY(visitor,selection)
);
--> statement-breakpoint
CREATE INDEX kit_deadline ON creator_kits(issued);
--> statement-breakpoint
CREATE TABLE creator_versions (
  id TEXT NOT NULL, rev INTEGER NOT NULL, uid TEXT NOT NULL, created INTEGER NOT NULL,
  category TEXT NOT NULL, meta TEXT NOT NULL, body TEXT NOT NULL, source INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(id,rev)
);
--> statement-breakpoint
CREATE INDEX version_date ON creator_versions(created);
--> statement-breakpoint
CREATE VIEW creator_current AS SELECT v.* FROM creator_versions v JOIN
 (SELECT id,MAX(rev) AS n FROM creator_versions GROUP BY id) latest
 ON latest.id=v.id AND latest.n=v.rev;
--> statement-breakpoint
CREATE TRIGGER creator_advance AFTER INSERT ON creator_versions BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER legacy_insert AFTER INSERT ON places BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER legacy_update AFTER UPDATE ON places BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER legacy_delete AFTER DELETE ON places BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TABLE creator_reports (
  id TEXT NOT NULL, rev INTEGER NOT NULL, reporter TEXT NOT NULL, reason TEXT NOT NULL, created INTEGER NOT NULL,
  PRIMARY KEY(id,rev,reporter)
);
