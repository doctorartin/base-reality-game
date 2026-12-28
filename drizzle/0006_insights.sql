-- Message text is intentionally isolated from profiles, activity and traces.
CREATE TABLE feedback_inbox (
  id TEXT PRIMARY KEY NOT NULL,
  created INTEGER NOT NULL,
  quota TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('feedback','feature')),
  source TEXT NOT NULL CHECK(source IN ('help','knockout')),
  body TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX feedback_day ON feedback_inbox(quota);
--> statement-breakpoint
CREATE INDEX feedback_date ON feedback_inbox(created);
--> statement-breakpoint
-- No handle or account key. Player is empty until this browser opts in.
CREATE TABLE journey_runs (
  id TEXT PRIMARY KEY NOT NULL,
  started INTEGER NOT NULL,
  updated INTEGER NOT NULL,
  player TEXT NOT NULL,
  platform TEXT NOT NULL,
  city TEXT NOT NULL,
  source TEXT NOT NULL,
  campaign TEXT NOT NULL,
  creative TEXT NOT NULL,
  previous INTEGER NOT NULL,
  elapsed INTEGER NOT NULL,
  status TEXT NOT NULL,
  part INTEGER NOT NULL,
  cleared INTEGER NOT NULL,
  progress TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX journey_date ON journey_runs(started);
--> statement-breakpoint
CREATE TABLE journey_packets (
  session TEXT NOT NULL REFERENCES journey_runs(id) ON DELETE CASCADE,
  part INTEGER NOT NULL,
  data TEXT NOT NULL,
  PRIMARY KEY(session, part)
) WITHOUT ROWID;
--> statement-breakpoint
-- Short-lived ad attribution by random outbound invite. The existing
-- referral report supplies validated arrivals from other browsers.
CREATE TABLE journey_invites (
  link TEXT PRIMARY KEY NOT NULL,
  created INTEGER NOT NULL,
  source TEXT NOT NULL,
  campaign TEXT NOT NULL,
  creative TEXT NOT NULL
);
--> statement-breakpoint
CREATE INDEX journey_invite_date ON journey_invites(created);
--> statement-breakpoint
-- Anonymous counts of tagged document requests, including early exits
-- before the game script loads. No headers, IP, click or device IDs.
CREATE TABLE campaign_landings (
  hour INTEGER NOT NULL,
  source TEXT NOT NULL,
  campaign TEXT NOT NULL,
  creative TEXT NOT NULL,
  hits INTEGER NOT NULL,
  PRIMARY KEY(hour,source,campaign,creative)
) WITHOUT ROWID;
