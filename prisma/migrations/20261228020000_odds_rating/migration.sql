-- An admin's starting odds for someone with no past results. Only admins see it. Null = 40.
ALTER TABLE "RacerListEntry" ADD COLUMN     "oddsRating" DOUBLE PRECISION;

-- Time trials can move it. What it was before, and by how many points they said to, so a reset can undo it.
ALTER TABLE "RacerListEntry" ADD COLUMN     "oddsBefore" DOUBLE PRECISION,
ADD COLUMN     "trialPoints" INTEGER;

-- Numbers already set for new racers were showing as their Kart IQ. Keep the odds, drop the Kart IQ.
UPDATE "RacerListEntry" r SET "oddsRating" = r."kartIqSet", "kartIqSet" = NULL
WHERE r."kartIqSet" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "PastResult" p WHERE p."racerId" = r."id");
