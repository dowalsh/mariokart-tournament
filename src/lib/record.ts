// Puts a finished tournament on the record: past results (Kart IQ, badges, places on profiles) and the bracket on /past.
import type { Prisma } from "@/generated/prisma/client";
import { finishing } from "./finishing";
import { raceNames } from "./raceName";
import { formatTime } from "./timeTrial";

/** The same names the night used (lib/raceName.ts): two races are semi-finals, three or four quarter-finals. */
const kindOf = (races: number) => (races === 1 ? "FINAL" : races === 2 ? "SF" : races <= 4 ? "QF" : "HEAT");

/** Everything the record needs, or why it can't be made yet. */
async function readNight(tx: Prisma.TransactionClient) {
  const [ev, rounds, sudden, times] = await Promise.all([
    tx.event.findUniqueOrThrow({ where: { id: "default" } }),
    tx.round.findMany({ where: { status: "PUBLISHED" }, orderBy: { number: "asc" }, include: { heats: { orderBy: { number: "asc" }, include: { results: { where: { superseded: false }, orderBy: { version: "desc" }, take: 1 } } } } }),
    tx.heat.findMany({ where: { suddenDeath: true }, orderBy: { number: "asc" }, include: { results: { where: { superseded: false }, orderBy: { version: "desc" }, take: 1 } } }),
    tx.timeTrial.findMany(),
  ]);
  if (ev.testFrom) return { problem: "A test run is on." };
  if (ev.status !== "NIGHT_OVER") return { problem: "The night isn't over." };
  // Sudden death races can sit in a round of their own; they're counted once, as sudden death.
  const bracket = rounds.map((r) => ({ ...r, heats: r.heats.filter((h) => !h.suddenDeath) })).filter((r) => r.heats.length);
  const final = bracket[bracket.length - 1];
  if (final?.heats.length !== 1) return { problem: "There's no final." };
  const suddenNames = raceNames({ number: 0, heats: sudden });
  const races = [
    ...sudden.map((h) => ({ ...h, kind: "SUDDEN_DEATH", label: suddenNames.get(h.id)! })),
    ...bracket.flatMap((r) => {
      const names = raceNames(r);
      return r.heats.map((h) => ({ ...h, kind: kindOf(r.heats.length), label: names.get(h.id)! }));
    }),
  ];
  if (races.some((h) => h.state !== "APPROVED" || !h.results[0])) return { problem: "Every race needs an approved result." };
  const ms = new Map(times.map((t) => [t.racerId, t.ms]));
  const { ranking, total } = finishing({
    rounds: bracket.map((r) => ({ number: r.number, heatIds: r.heats.map((h) => h.id) })),
    heats: races.map((h) => ({ id: h.id, state: h.state, through: h.through, suddenDeath: h.suddenDeath, racers: h.racerIds.map((id) => ({ id })), result: { order: h.results[0].order } })),
    timeTrial: { rows: times.map((t) => ({ racerId: t.racerId, ms: t.ms })) },
  });
  if (ranking.length !== total) return { problem: "Not everyone's place is settled." };
  const year = (final.publishedAt ?? new Date()).getFullYear();
  return { year, races, ranking, ms };
}

export type Recorded = { year: number; racers: number; races: number; times: number } | { problem: string };

/** Replaces the year's record with what the night's own races say, so it's safe to run again. The night itself isn't touched. */
export async function recordTournament(tx: Prisma.TransactionClient, check = false): Promise<Recorded> {
  const night = await readNight(tx);
  if ("problem" in night) return { problem: night.problem! };
  const { year, races, ranking, ms } = night;
  const out = { year, racers: ranking.length, races: races.length, times: ranking.filter((r) => ms.has(r.racerId)).length };
  if (check) return out;
  const ids = ranking.map((r) => r.racerId);
  const listed = await tx.racerListEntry.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
  // Spelled as in the years before: two spellings of one person look like two people when names are shortened.
  const before = await tx.pastRacer.findMany({ where: { racerId: { in: ids }, year: { lt: year } }, orderBy: { year: "asc" }, select: { racerId: true, name: true } });
  const names = new Map([...listed.map((r) => [r.id, r.name] as const), ...before.map((r) => [r.racerId!, r.name] as const)]);

  await tx.pastResult.deleteMany({ where: { year } });
  await tx.pastTournament.deleteMany({ where: { year } });
  const raised = await tx.ledgerEntry.aggregate({ where: { userId: null }, _sum: { amountCents: true } });
  await tx.pastTournament.create({ data: { year, racers: ranking.length, raisedCents: raised._sum.amountCents ?? 0 } });
  await tx.pastResult.createMany({ data: ranking.map((r) => ({ ...r, year })) });

  await tx.pastYear.deleteMany({ where: { year } }); // its racers, races and places go with it
  const through = [...new Set(races.filter((h) => h.kind !== "FINAL").map((h) => h.through))];
  await tx.pastYear.create({ data: { year, summary: through.length === 1 ? `Top ${through[0]} went through in every race.` : "" } });
  const person = (racerId: string) => `${year}-${racerId}`; // the same every time, so a contested result still points at it
  await tx.pastRacer.createMany({
    data: ranking.map(({ racerId, place }) => {
      const t = ms.get(racerId);
      return {
        id: person(racerId), year, racerId, name: names.get(racerId)!, place, confidence: "CONFIRMED" as const,
        ...(t === undefined ? {} : { trialMs: t, trialText: formatTime(t), trialConfidence: "CONFIRMED" as const }),
      };
    }),
  });
  await tx.pastRace.createMany({ data: races.map((h, i) => ({ id: `${year}-${h.id}`, year, round: h.kind, order: i, label: h.label })) });
  await tx.pastFinish.createMany({
    data: races.flatMap((h) =>
      h.results[0].order.map((racerId, i) => ({
        id: `${year}-${h.id}-${racerId}`, raceId: `${year}-${h.id}`, pastRacerId: person(racerId), order: i, place: i + 1,
        through: h.kind !== "FINAL" && i < h.through, confidence: "CONFIRMED" as const,
      })),
    ),
  });
  return out;
}
