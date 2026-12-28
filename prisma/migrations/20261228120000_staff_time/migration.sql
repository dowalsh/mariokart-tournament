-- The game's expert staff ghost time for the time trial track, in milliseconds.
ALTER TABLE "Event" ADD COLUMN "trialStaffMs" INTEGER;
-- Dry Dry Ruins is 2:14.286 (https://www.mariowiki.com/Dry_Dry_Ruins_(race_course)).
UPDATE "Event" SET "trialStaffMs" = 134286 WHERE lower("trialTrack") = 'dry dry ruins';
