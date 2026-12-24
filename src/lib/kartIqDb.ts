import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { kartIqFor, pastStats, ratingFromKartIq } from "./kartIq";

/** Everyone's Kart IQ as it counts now, whether an admin set it, and the odds weight it gives. */
export async function loadKartIqs(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const [list, tournaments, placings] = await Promise.all([
    tx.racerListEntry.findMany({ select: { id: true, kartIqSet: true } }),
    tx.pastTournament.findMany(),
    tx.pastResult.findMany(),
  ]);
  const stats = pastStats(tournaments, placings);
  return new Map(
    list.map((r) => {
      const worked = stats.get(r.id)?.kartIqExact ?? null;
      const kartIq = kartIqFor(r.kartIqSet, worked);
      return [r.id, { kartIq, worked, set: r.kartIqSet !== null, rating: ratingFromKartIq(kartIq) }];
    }),
  );
}
