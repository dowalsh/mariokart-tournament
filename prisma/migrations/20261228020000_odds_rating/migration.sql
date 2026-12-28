-- An admin's starting odds for someone with no past results. Only admins see it. Null = 40.
ALTER TABLE "RacerListEntry" ADD COLUMN     "oddsRating" DOUBLE PRECISION;

-- Numbers already set for new racers were showing as their Kart IQ. Keep the odds, drop the Kart IQ.
UPDATE "RacerListEntry" r SET "oddsRating" = r."kartIqSet", "kartIqSet" = NULL
WHERE r."kartIqSet" IS NOT NULL AND NOT EXISTS (SELECT 1 FROM "PastResult" p WHERE p."racerId" = r."id");
