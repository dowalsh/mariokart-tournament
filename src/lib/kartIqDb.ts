import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "./db";
import { oddsNumber, pastStats, ratingFromKartIq } from "./kartIq";

/** The number behind everyone's odds (Kart IQ, or a new racer's odds rating), whether an admin set it, and the odds weight it gives. Admins only. */
export async function loadKartIqs(tx: Prisma.TransactionClient | typeof prisma = prisma) {
  const [list, tournaments, placings] = await Promise.all([
    tx.racerListEntry.findMany({ select: { id: true, kartIqSet: true, oddsRating: true } }),
    tx.pastTournament.findMany(),
    tx.pastResult.findMany(),
  ]);
  const stats = pastStats(tournaments, placings);
  return new Map(
    list.map((r) => {
      const worked = stats.get(r.id)?.kartIqExact ?? null;
      const kartIq = oddsNumber(r, worked);
      return [r.id, { kartIq, worked, set: (worked === null ? r.oddsRating : r.kartIqSet) !== null, rating: ratingFromKartIq(kartIq) }];
    }),
  );
}
