CREATE TABLE loop_steps (
  visitor TEXT NOT NULL,
  run TEXT NOT NULL,
  day TEXT NOT NULL,
  created INTEGER NOT NULL,
  city TEXT NOT NULL,
  platform TEXT NOT NULL,
  build TEXT NOT NULL,
  arm TEXT NOT NULL,
  step TEXT NOT NULL,
  seq INTEGER NOT NULL,
  ms INTEGER NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  link TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT '',
  moment TEXT NOT NULL DEFAULT '',
  fresh INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY(visitor, run, step, detail),
  UNIQUE(visitor, run, seq)
);
--> statement-breakpoint
CREATE INDEX loop_arrivals ON loop_steps(day, visitor, run) WHERE step='arrival';
--> statement-breakpoint
CREATE INDEX loop_first_seen ON loop_steps(visitor, created) WHERE step='arrival';
--> statement-breakpoint
CREATE INDEX loop_incoming ON loop_steps(link, step) WHERE link<>'';
--> statement-breakpoint
CREATE UNIQUE INDEX loop_source ON loop_steps(link) WHERE step='tap';
--> statement-breakpoint
CREATE UNIQUE INDEX loop_completion ON loop_steps(visitor, run, link) WHERE step IN ('copied','returned');
