// Past brackets: what /past reads, contesting a result, and loading the years in.
import { z } from "zod";
import type { User } from "@/generated/prisma/client";
import { prisma } from "./db";
import { ActionError } from "./engine";
import { ordinal } from "./format";
import { sameName } from "./names";
import { photoUrl } from "./state";
import { shownNames, tidyName } from "./shownName";

export type Past = NonNullable<Awaited<ReturnType<typeof getPast>>>;
export type PastRacerView = Past["racers"][number];
export type PastRaceView = Past["races"][number];
export type PastFinishView = PastRaceView["finishes"][number];

/** People in past years go by the same short names as everyone else, and by a name they chose if they're here this year. */
async function pastNamer() {
  const [users, list, past] = await Promise.all([
    prisma.user.findMany({ where: { status: { not: "REJECTED" } }, select: { displayName: true } }),
    prisma.racerListEntry.findMany({ where: { pastRacers: { none: {} } }, select: { name: true } }),
    prisma.pastRacer.findMany({ distinct: ["name"], select: { name: true } }),
  ]);
  const names = shownNames(users, [...list, ...past]);
  return (p: { name: string; racer: { user: { status: string; chosenName: string | null } | null } | null }) => {
    const u = p.racer?.user;
    return names.racer({ name: p.name, pretend: false }, u?.status === "APPROVED" ? u : null);
  };
}
const WITH_ACCOUNT = { racer: { select: { user: { select: { id: true, status: true, chosenName: true, photoVersion: true } } } } } as const;

/** One year, or the newest. Null if there's nothing to show. */
export async function getPast(wanted?: number) {
  const years = (await prisma.pastYear.findMany({ orderBy: { year: "desc" }, select: { year: true } })).map((y) => y.year);
  const year = wanted && years.includes(wanted) ? wanted : years[0];
  if (!year) return null;
  const [y, name, tournament] = await Promise.all([
    prisma.pastYear.findUniqueOrThrow({
      where: { year },
      include: {
        racers: { orderBy: [{ place: "asc" }, { trialMs: { sort: "asc", nulls: "last" } }, { name: "asc" }], include: WITH_ACCOUNT },
        races: { orderBy: { order: "asc" }, include: { finishes: { orderBy: { order: "asc" } } } },
      },
    }),
    pastNamer(),
    prisma.pastTournament.findUnique({ where: { year }, select: { raisedCents: true } }),
  ]);
  const count = new Map<number, number>();
  for (const r of y.racers) count.set(r.place, (count.get(r.place) ?? 0) + 1);
  return {
    years,
    year,
    summary: y.summary,
    raisedCents: tournament?.raisedCents ?? null,
    racers: y.racers.map((r) => ({
      id: r.id, name: name(r), racerId: r.racerId, photo: r.racer?.user?.status === "APPROVED" ? photoUrl(r.racer.user) : null, place: r.place, joint: count.get(r.place)! > 1, confidence: r.confidence, source: r.source, league: r.league,
      trial: r.trialMs === null ? null : { ms: r.trialMs, text: r.trialText!, confidence: r.trialConfidence! },
    })),
    races: y.races.map((r) => ({
      id: r.id, round: r.round, league: r.league, label: r.label,
      finishes: r.finishes.map((f) => ({
        id: f.id, racerId: f.pastRacerId, place: f.place, through: f.through, confidence: f.confidence, source: f.source, character: f.character, points: f.points,
      })),
    })),
  };
}

export type PastYearRow = Awaited<ReturnType<typeof getYears>>[number];
/** Every tournament, newest first: who won and what it raised. */
export async function getYears() {
  const [years, champions, name] = await Promise.all([
    prisma.pastTournament.findMany({ orderBy: { year: "desc" } }),
    prisma.pastRacer.findMany({ where: { place: 1 }, include: WITH_ACCOUNT }),
    pastNamer(),
  ]);
  return years.map((y) => ({ year: y.year, racers: y.racers, raisedCents: y.raisedCents, champion: champions.filter((c) => c.year === y.year).map(name).join(" and ") || null }));
}

export type PastRaceRow = Awaited<ReturnType<typeof getRaces>>[number];
/** One racer's races, or with more, the races at least two of them were in. Newest year first, each year in the order it was raced. */
export async function getRaces(racerIds: string[]) {
  const races = await prisma.pastRace.findMany({
    where: { finishes: { some: { pastRacer: { racerId: { in: racerIds } } } } },
    include: { finishes: { where: { pastRacer: { racerId: { in: racerIds } } }, select: { place: true, through: true, pastRacer: { select: { racerId: true } } } } },
  });
  return races
    .filter((r) => r.finishes.length >= Math.min(2, racerIds.length))
    .sort((a, b) => b.year - a.year || stage(a.round) - stage(b.round) || a.order - b.order)
    .map((r) => ({ id: r.id, year: r.year, label: r.label, finishes: r.finishes.map((f) => ({ racerId: f.pastRacer.racerId!, place: f.place, through: f.through })) }));
}
const ROUNDS = ["SUDDEN_DEATH", "QUALIFIER", "GROUP", "HEAT", "ELIMINATION", "QF", "SF", "FINAL"];
const stage = (round: string) => ROUNDS.indexOf(round);

// ---------- contesting ----------

export const CONTEST_MAX = 500;
const NAME_MAX = 40;
/** Anyone can write in without signing in, so there's a limit on how many can be waiting. */
const WAITING_MAX = 300;

const contestInput = z.object({ targetId: z.string().max(80), text: z.string(), name: z.string().optional() });

/** What they tapped, in words. Built here, never taken from the browser. */
async function describe(id: string): Promise<{ year: number; about: string } | null> {
  const name = await pastNamer();
  const time = id.endsWith(":time");
  const racer = await prisma.pastRacer.findUnique({ where: { id: time ? id.slice(0, -5) : id }, include: WITH_ACCOUNT });
  if (racer && time) return { year: racer.year, about: `Time trial: ${name(racer)}, ${racer.trialText ?? "no time"}` };
  if (racer) return { year: racer.year, about: `${name(racer)}, ${ordinal(racer.place)} overall` };
  const race = await prisma.pastRace.findUnique({ where: { id } });
  if (race) return { year: race.year, about: race.label };
  const f = await prisma.pastFinish.findUnique({ where: { id }, include: { race: true, pastRacer: { include: WITH_ACCOUNT } } });
  return f && { year: f.race.year, about: `${f.race.label}: ${name(f.pastRacer)}, ${f.place ? ordinal(f.place) : "place not known"}` };
}

export async function contestPast(viewer: User | null, body: unknown) {
  const parsed = contestInput.safeParse(body);
  if (!parsed.success) throw new ActionError("Something's missing. Try again.");
  const text = parsed.data.text.trim();
  if (!text) throw new ActionError("Say what's wrong first.");
  if (text.length > CONTEST_MAX) throw new ActionError(`Keep it to ${CONTEST_MAX} characters.`);
  const byName = viewer ? viewer.displayName : tidyName(parsed.data.name ?? "").slice(0, NAME_MAX);
  if (!byName) throw new ActionError("Add your name, so we know who to ask.");
  const target = await describe(parsed.data.targetId);
  if (!target) throw new ActionError("That result has changed. Refresh and try again.", 409);
  if ((await prisma.pastContest.count({ where: { handledAt: null } })) >= WAITING_MAX) throw new ActionError("Too many are waiting right now. Tell an admin instead.", 429);
  await prisma.pastContest.create({ data: { ...target, targetId: parsed.data.targetId, text, byName, userId: viewer?.id ?? null } });
}

export async function handlePastContest(actor: User, id: string) {
  if (actor.role !== "ADMIN") throw new ActionError("Admins only", 403);
  const { count } = await prisma.pastContest.updateMany({ where: { id, handledAt: null }, data: { handledAt: new Date(), handledById: actor.id } });
  if (!count) throw new ActionError("That one has already been handled.", 409);
}

/** Waiting on an admin, oldest first. */
export const openPastContests = () =>
  prisma.pastContest.findMany({
    where: { handledAt: null },
    orderBy: { createdAt: "asc" },
    select: { id: true, year: true, about: true, text: true, byName: true, userId: true, createdAt: true },
  });

// ---------- loading ----------

const confidence = z.enum(["CONFIRMED", "LIKELY", "GUESS", "UNKNOWN"]);
const pastFile = z.array(
  z.strictObject({
    year: z.number().int(),
    summary: z.string(),
    racers: z.array(
      z.strictObject({
        id: z.string(), name: z.string(), listed: z.string(), place: z.number().int().positive(), confidence, source: z.string().optional(), league: z.string().optional(),
        trialMs: z.number().int().positive().optional(), trialText: z.string().optional(), trialConfidence: confidence.optional(),
      }),
    ),
    races: z.array(
      z.strictObject({
        id: z.string(), round: z.string(), league: z.string().optional(), order: z.number().int(), label: z.string(),
        finishes: z.array(
          z.strictObject({
            id: z.string(), racer: z.string(), order: z.number().int(), place: z.number().int().positive().nullable(), through: z.boolean().nullable(),
            confidence, source: z.string().optional(), character: z.string().optional(), points: z.number().int().optional(),
          }),
        ),
      }),
    ),
  }),
);

/** Replaces each year in the file. `listed` is the racer's name on this year's list; people who aren't on it stay as names only. */
export async function loadPastBrackets(json: string, check: boolean) {
  const years = pastFile.parse(JSON.parse(json));
  const list = await prisma.racerListEntry.findMany({ select: { id: true, name: true } });
  const linkOf = (listed: string) => list.find((e) => sameName(e.name, listed))?.id ?? null;
  const unlinked = [...new Set(years.flatMap((y) => y.racers.filter((r) => !linkOf(r.listed)).map((r) => r.name)))];
  const out = years.map((y) => ({ year: y.year, racers: y.racers.length, races: y.races.length, places: y.races.reduce((s, r) => s + r.finishes.length, 0), times: y.racers.filter((r) => r.trialMs).length }));
  if (!check)
    await prisma.$transaction(
      async (tx) => {
        for (const { year, summary, racers, races } of years) {
          await tx.pastYear.deleteMany({ where: { year } }); // its racers, races and places go with it
          await tx.pastYear.create({ data: { year, summary } });
          await tx.pastRacer.createMany({ data: racers.map(({ listed, ...r }) => ({ ...r, year, racerId: linkOf(listed) })) });
          await tx.pastRace.createMany({ data: races.map(({ finishes: _, ...r }) => ({ ...r, year })) });
          await tx.pastFinish.createMany({ data: races.flatMap((r) => r.finishes.map(({ racer, ...f }) => ({ ...f, raceId: r.id, pastRacerId: racer }))) });
        }
      },
      { timeout: 60000, maxWait: 10000 },
    );
  return { years: out, unlinked };
}
