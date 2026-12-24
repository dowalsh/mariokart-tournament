import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { raceNames, savedName } from "./raceName";

/** Names any race, for lists of bets that reach across rounds. */
export async function loadRaceNamer(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const rounds = await tx.round.findMany({ select: { number: true, heats: { select: { id: true, number: true } } } });
  const names = new Map(rounds.flatMap((r) => [...raceNames(r)]));
  return (h: { id: string; label: string | null }) => names.get(h.id) ?? savedName(h.label);
}
