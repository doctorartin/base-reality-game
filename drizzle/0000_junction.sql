CREATE TABLE profiles (uid TEXT PRIMARY KEY, handle TEXT NOT NULL COLLATE NOCASE UNIQUE, color TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE places (id TEXT PRIMARY KEY, label TEXT NOT NULL, uid TEXT NOT NULL, file TEXT NOT NULL, size INTEGER NOT NULL, status TEXT NOT NULL, created INTEGER NOT NULL);
--> statement-breakpoint
CREATE TABLE activity (day TEXT NOT NULL, visitor TEXT NOT NULL, kind TEXT NOT NULL, area TEXT NOT NULL, hits INTEGER NOT NULL, last INTEGER NOT NULL, PRIMARY KEY(day,visitor,kind,area));
--> statement-breakpoint
CREATE TABLE rewards (uid TEXT NOT NULL, action TEXT NOT NULL, xp INTEGER NOT NULL, PRIMARY KEY(uid,action));
