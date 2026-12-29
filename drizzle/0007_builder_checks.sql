-- Counters only. Deliberately no account, visitor, campaign, kit, site,
-- upload/session key, exact timestamp, raw text or file data.
CREATE TABLE builder_checks (
  day TEXT NOT NULL, release TEXT NOT NULL, platform TEXT NOT NULL,
  mode TEXT NOT NULL, flow TEXT NOT NULL, scope TEXT NOT NULL,
  step TEXT NOT NULL, file TEXT NOT NULL, size TEXT NOT NULL,
  version TEXT NOT NULL, hits INTEGER NOT NULL,
  PRIMARY KEY(day,release,platform,mode,flow,scope,step,file,size,version)
) WITHOUT ROWID;
