-- Racers come from the admin's racer list; accounts link to a racer.

-- Bets point at a racer (RacerListEntry), not an account.
ALTER TABLE "Bet" RENAME COLUMN "racerUserId" TO "racerId";

-- Custom races sit outside rounds.
ALTER TABLE "Heat" ADD COLUMN "label" TEXT,
ADD COLUMN "noBets" BOOLEAN NOT NULL DEFAULT false,
ALTER COLUMN "roundId" DROP NOT NULL;

ALTER TABLE "User" ADD COLUMN "claimedRacerId" TEXT,
ADD COLUMN "revolutHandle" TEXT;

-- Pending sign-ups only claim a racer; the link happens on approval.
UPDATE "User" SET "claimedRacerId" = "racerListEntryId", "racerListEntryId" = NULL WHERE "status" <> 'APPROVED';

-- One account per racer: keep the earliest approved link.
UPDATE "User" u SET "racerListEntryId" = NULL
WHERE "racerListEntryId" IS NOT NULL AND EXISTS (
  SELECT 1 FROM "User" o WHERE o."racerListEntryId" = u."racerListEntryId" AND o."createdAt" < u."createdAt"
);

CREATE UNIQUE INDEX "User_racerListEntryId_key" ON "User"("racerListEntryId");
