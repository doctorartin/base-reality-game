-- Optional builder evidence, independent of visitors, accounts, places,
-- campaigns and replay. One bounded milestone summary per attempt and flow.
-- The Worker allocates 256 slots per UTC day and keeps 7 days.
CREATE TABLE builder_attempts (
  slot INTEGER PRIMARY KEY,
  day TEXT NOT NULL, release TEXT NOT NULL,
  platform TEXT NOT NULL, browser TEXT NOT NULL,
  build TEXT NOT NULL CHECK(length(build)=32),
  attempt TEXT NOT NULL CHECK(length(attempt)=32),
  flow TEXT NOT NULL, scope TEXT NOT NULL,
  resumed INTEGER NOT NULL CHECK(resumed IN (0,1)),
  file TEXT NOT NULL, size TEXT NOT NULL, version TEXT NOT NULL,
  steps TEXT NOT NULL CHECK(json_valid(steps) AND length(steps)<=4096),
  latency TEXT NOT NULL CHECK(json_valid(latency) AND length(latency)<=4096),
  UNIQUE (attempt,flow)
);
--> statement-breakpoint
-- Direct aggregate reads omit even the random aliases. Rows are attributed
-- to the day and release of the attempt's first accepted signal.
CREATE VIEW builder_evidence_counts AS
SELECT a.day,a.release,a.platform,a.browser,a.scope,a.flow,a.resumed,
       a.file,a.size,a.version,s.key AS step,
       coalesce(json_extract(a.latency,'$."'||s.key||'"'),'unknown') AS latency_band,
       count(*) AS attempts
FROM builder_attempts AS a, json_each(a.steps) AS s
WHERE a.day BETWEEN date('now','-6 day') AND date('now')
GROUP BY a.day,a.release,a.platform,a.browser,a.scope,a.flow,a.resumed,
         a.file,a.size,a.version,s.key,latency_band;
