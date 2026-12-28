-- Wii 3, which Wiis a round uses, and custom races waiting for one particular Wii.
ALTER TYPE "WiiSlot" ADD VALUE 'WII3' BEFORE 'DONE';
ALTER TABLE "Event" ADD COLUMN "wii3Name" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Round" ADD COLUMN "wiis" "WiiSlot"[] DEFAULT ARRAY['WII1', 'WII2']::"WiiSlot"[];
ALTER TABLE "Heat" ADD COLUMN "forWii" "WiiSlot";
