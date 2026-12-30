-- Race season or post-season, switched in Admin > Night. Everything starts in race season, so nothing changes until an admin switches.
CREATE TYPE "EventMode" AS ENUM ('RACE_SEASON', 'POST_SEASON');
ALTER TABLE "Event" ADD COLUMN "mode" "EventMode" NOT NULL DEFAULT 'RACE_SEASON';
