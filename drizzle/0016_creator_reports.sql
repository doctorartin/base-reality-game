-- One bounded, private estimate per expiring inbox. No public reservation,
-- visitor identity, location history or free text. V1 rows continue working.
ALTER TABLE creator_inbox ADD COLUMN report TEXT CHECK(length(report)<=256);
--> statement-breakpoint
ALTER TABLE creator_inbox ADD COLUMN reports INTEGER NOT NULL DEFAULT 0 CHECK(reports BETWEEN 0 AND 60);
--> statement-breakpoint
ALTER TABLE creator_inbox ADD COLUMN silenced INTEGER NOT NULL DEFAULT 0 CHECK(silenced IN (0,1));
--> statement-breakpoint
-- Preserve existing help/knockout constraints and all older messages. A
-- typed builder submission stays in the same rate-limited feedback inbox.
ALTER TABLE feedback_inbox ADD COLUMN builder_kind TEXT CHECK(builder_kind IN ('feedback','bug','feature'));
