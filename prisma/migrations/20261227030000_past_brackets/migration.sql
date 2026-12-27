-- CreateEnum
CREATE TYPE "PastConfidence" AS ENUM ('CONFIRMED', 'LIKELY', 'GUESS', 'UNKNOWN');

-- CreateTable
CREATE TABLE "PastYear" (
    "year" INTEGER NOT NULL,
    "summary" TEXT NOT NULL,

    CONSTRAINT "PastYear_pkey" PRIMARY KEY ("year")
);

-- CreateTable
CREATE TABLE "PastRacer" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "racerId" TEXT,
    "place" INTEGER NOT NULL,
    "confidence" "PastConfidence" NOT NULL,
    "source" TEXT,
    "league" TEXT,
    "trialMs" INTEGER,
    "trialText" TEXT,
    "trialConfidence" "PastConfidence",

    CONSTRAINT "PastRacer_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PastRace" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "round" TEXT NOT NULL,
    "league" TEXT,
    "order" INTEGER NOT NULL,
    "label" TEXT NOT NULL,

    CONSTRAINT "PastRace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PastFinish" (
    "id" TEXT NOT NULL,
    "raceId" TEXT NOT NULL,
    "pastRacerId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "place" INTEGER,
    "through" BOOLEAN,
    "confidence" "PastConfidence" NOT NULL,
    "source" TEXT,
    "character" TEXT,
    "points" INTEGER,

    CONSTRAINT "PastFinish_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PastContest" (
    "id" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "targetId" TEXT NOT NULL,
    "about" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "byName" TEXT NOT NULL,
    "userId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "handledAt" TIMESTAMP(3),
    "handledById" TEXT,

    CONSTRAINT "PastContest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PastRacer_year_name_key" ON "PastRacer"("year", "name");

-- CreateIndex
CREATE UNIQUE INDEX "PastFinish_raceId_pastRacerId_key" ON "PastFinish"("raceId", "pastRacerId");

-- CreateIndex
CREATE INDEX "PastContest_handledAt_idx" ON "PastContest"("handledAt");

-- AddForeignKey
ALTER TABLE "PastRacer" ADD CONSTRAINT "PastRacer_year_fkey" FOREIGN KEY ("year") REFERENCES "PastYear"("year") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PastRacer" ADD CONSTRAINT "PastRacer_racerId_fkey" FOREIGN KEY ("racerId") REFERENCES "RacerListEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PastRace" ADD CONSTRAINT "PastRace_year_fkey" FOREIGN KEY ("year") REFERENCES "PastYear"("year") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PastFinish" ADD CONSTRAINT "PastFinish_raceId_fkey" FOREIGN KEY ("raceId") REFERENCES "PastRace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PastFinish" ADD CONSTRAINT "PastFinish_pastRacerId_fkey" FOREIGN KEY ("pastRacerId") REFERENCES "PastRacer"("id") ON DELETE CASCADE ON UPDATE CASCADE;

