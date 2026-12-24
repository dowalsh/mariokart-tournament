-- CreateEnum
CREATE TYPE "CorrectionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "Heat" ADD COLUMN "suddenDeath" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "TimeTrial" (
    "racerId" TEXT NOT NULL,
    "ms" INTEGER NOT NULL,
    "enteredById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimeTrial_pkey" PRIMARY KEY ("racerId")
);

-- CreateTable
CREATE TABLE "TimeCorrection" (
    "id" TEXT NOT NULL,
    "racerId" TEXT NOT NULL,
    "ms" INTEGER NOT NULL,
    "status" "CorrectionStatus" NOT NULL DEFAULT 'PENDING',
    "submittedById" TEXT NOT NULL,
    "handledById" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "TimeCorrection_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "TimeCorrection_status_idx" ON "TimeCorrection"("status");

-- AddForeignKey
ALTER TABLE "TimeTrial" ADD CONSTRAINT "TimeTrial_racerId_fkey" FOREIGN KEY ("racerId") REFERENCES "RacerListEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TimeCorrection" ADD CONSTRAINT "TimeCorrection_racerId_fkey" FOREIGN KEY ("racerId") REFERENCES "RacerListEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;
