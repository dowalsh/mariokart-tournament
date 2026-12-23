-- CreateEnum
CREATE TYPE "LeaderboardBy" AS ENUM ('BALANCE', 'PROFIT');

-- AlterTable
ALTER TABLE "Event" ADD COLUMN     "leaderboardBy" "LeaderboardBy" NOT NULL DEFAULT 'BALANCE';
