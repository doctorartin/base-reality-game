-- Small single-area pilot. No account, title, raw network address, plaintext
-- document, plaintext capability or persistent builder ID is stored here.
CREATE TABLE creator_inbox(
  reader TEXT PRIMARY KEY CHECK(length(reader)=64),
  writer TEXT UNIQUE NOT NULL CHECK(length(writer)=64),
  scope TEXT NOT NULL CHECK(length(scope)=64),
  public_key TEXT NOT NULL CHECK(length(public_key)<=448),
  target TEXT NOT NULL CHECK(length(target)<=24576),
  expires INTEGER NOT NULL,
  opened INTEGER NOT NULL, updated INTEGER NOT NULL, started INTEGER, checking INTEGER,
  state INTEGER NOT NULL DEFAULT 0 CHECK(state BETWEEN 0 AND 3),
  active_until INTEGER NOT NULL DEFAULT 0,
  quiet INTEGER NOT NULL DEFAULT 0,
  retries INTEGER NOT NULL DEFAULT 0 CHECK(retries BETWEEN 0 AND 12),
  minute INTEGER NOT NULL DEFAULT 0, pulls INTEGER NOT NULL DEFAULT 0,
  checksum TEXT, packet TEXT CHECK(length(packet)<=351000)
) WITHOUT ROWID;
--> statement-breakpoint
CREATE INDEX creator_inbox_expiry ON creator_inbox(expires);
--> statement-breakpoint
CREATE TABLE creator_inbox_budget(
  bucket TEXT PRIMARY KEY, day INTEGER NOT NULL, count INTEGER NOT NULL,
  minute INTEGER NOT NULL, recent INTEGER NOT NULL
) WITHOUT ROWID;
--> statement-breakpoint
-- The map fence already serializes geographic holds, legacy publications
-- and city uploads. Only actual visible work can advance its revision.
CREATE TRIGGER creator_inbox_progress AFTER UPDATE OF active_until ON creator_inbox
WHEN NEW.active_until<>OLD.active_until BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
--> statement-breakpoint
CREATE TRIGGER creator_inbox_release AFTER DELETE ON creator_inbox
WHEN OLD.active_until>0 BEGIN
  INSERT INTO map_revision VALUES(1,1) ON CONFLICT(id) DO UPDATE SET seq=seq+1;
END;
