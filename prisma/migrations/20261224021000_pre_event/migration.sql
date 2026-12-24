-- AlterEnum. The default changes in the next migration: a new value can't be used in the transaction that adds it.
ALTER TYPE "EventStatus" ADD VALUE 'PRE_EVENT' BEFORE 'SETUP';

-- AlterTable
ALTER TABLE "Event" ADD COLUMN "trialTrack" TEXT NOT NULL DEFAULT '';
