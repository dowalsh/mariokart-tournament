-- The draw goes by linked accounts, with an admin's changes on top. Test runs fill it with pretend sign-ups.
ALTER TABLE "RacerListEntry" ADD COLUMN "drawOverride" BOOLEAN,
ADD COLUMN "pretend" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Event" ADD COLUMN "testFrom" "EventStatus";
