-- AlterTable. The existing event keeps its phase.
ALTER TABLE "Event" ALTER COLUMN "status" SET DEFAULT 'PRE_EVENT';
