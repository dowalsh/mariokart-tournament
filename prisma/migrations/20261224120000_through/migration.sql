-- How many racers go through from a race: 2 as normal, or 1 in some sudden death races.
ALTER TABLE "Heat" ADD COLUMN "through" INTEGER NOT NULL DEFAULT 2;
-- Any sudden death set up before this sent only its winner through.
UPDATE "Heat" SET "through" = 1 WHERE "suddenDeath";
