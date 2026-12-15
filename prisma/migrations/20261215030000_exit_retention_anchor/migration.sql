-- The legacy anchor is a conservative retention fallback, not a claimed closure time.
-- Pause retention and exit-case writes during deployment of this migration.
ALTER TABLE "ExitCase" ADD COLUMN "closedAt" TIMESTAMP(3),
ADD COLUMN "legacyRetentionAnchorAt" TIMESTAMP(3);

UPDATE "ExitCase"
SET "legacyRetentionAnchorAt" = CURRENT_TIMESTAMP AT TIME ZONE 'UTC'
WHERE "state" = 'DONE';
