import { prisma } from "./db";
import { pastFacts, type PastFact } from "./pastFacts";

/** Facts from past years about these racers (RacerListEntry ids), best first. */
export async function getPastFacts(racerIds: string[]): Promise<PastFact[]> {
  const [years, rows] = await Promise.all([
    prisma.pastYear.findMany({ orderBy: { year: "asc" }, select: { year: true } }),
    prisma.pastRacer.findMany({
      where: { racerId: { in: racerIds } },
      select: {
        racerId: true, year: true, place: true, confidence: true, trialMs: true, trialConfidence: true,
        finishes: { select: { raceId: true, place: true, through: true, confidence: true, race: { select: { round: true } } } },
      },
    }),
  ]);
  return pastFacts(
    rows.map((r) => ({
      racerId: r.racerId!, year: r.year, place: r.place, confidence: r.confidence,
      trial: r.trialMs === null ? null : { ms: r.trialMs, exact: r.trialConfidence === "CONFIRMED" },
      finishes: r.finishes.map(({ race, ...f }) => ({ ...f, round: race.round })),
    })),
    years.map((y) => y.year),
  );
}
