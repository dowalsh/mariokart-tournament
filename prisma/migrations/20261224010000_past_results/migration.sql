-- AlterTable
ALTER TABLE "RacerListEntry" ADD COLUMN     "racing" BOOLEAN NOT NULL DEFAULT true;

-- CreateTable
CREATE TABLE "PastTournament" (
    "year" INTEGER NOT NULL,
    "racers" INTEGER NOT NULL,
    "estimated" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "PastTournament_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "PastResult" (
    "id" TEXT NOT NULL,
    "racerId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "place" INTEGER NOT NULL,

    CONSTRAINT "PastResult_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PastResult_racerId_year_key" ON "PastResult"("racerId", "year");

-- AddForeignKey
ALTER TABLE "PastResult" ADD CONSTRAINT "PastResult_racerId_fkey" FOREIGN KEY ("racerId") REFERENCES "RacerListEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
