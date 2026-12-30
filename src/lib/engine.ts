// All writes go through here. Every mutation runs in one transaction that first
// takes a row lock on the Event singleton, so bets, locks, settlements and admin
// actions are applied strictly one at a time (spec 9.9 and 9.10).
import { Prisma } from "@/generated/prisma/client";
import type { BetLine, Heat, LedgerType, Role, User, WiiSlot } from "@/generated/prisma/client";
import { prisma } from "./db";
import type { LeaderboardBy } from "./leaderboard";
import { MAX_KART_IQ, parsePastCsv } from "./kartIq";
import { loadKartIqs } from "./kartIqDb";
import { suggestOdds, trialPoints } from "./oddsReview";
import { drawNext } from "./progression";
import { raceName, raceNames, roundLabel, savedName } from "./raceName";
import { loadRaceNamer } from "./raceNameDb";
import * as L from "./lmsr";
import { sameName, similarRacers } from "./names";
import { BRACKET, cut, drawSeeded, plan, formatTime, parseTime, standings } from "./timeTrial";
import { beforeNight, canRace, TRACK_MAX } from "./phase";
import { DRAW_USER, inDraw, racerLabel } from "./racing";
import { recordTournament } from "./record";
import { CHOSEN_NAME_MAX, shownNames, tidyName } from "./shownName";
import { defaultWiis, isStale, isWii, pickWiis, WII_NAME_MAX, wiiNames, WIIS, type Wii } from "./wii";
import { TV_SECONDS_MAX, TV_SECONDS_MIN } from "./tvScreens";
import { byPlace, COMMENT_MAX, euro, MESSAGE_MAX, TOP_UP_CENTS } from "./format";

export type Tx = Prisma.TransactionClient;

export class ActionError extends Error {
  status: number;
  extra?: Record<string, unknown>;
  constructor(message: string, status = 400, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.extra = extra;
  }
}

export const DEFAULT_RATING = L.DEFAULT_RATING;

// ---------- helpers ----------

export async function getEvent(tx: Tx | typeof prisma = prisma) {
  return tx.event.upsert({ where: { id: "default" }, update: {}, create: { id: "default" } });
}

async function run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return prisma.$transaction(
    async (tx) => {
      await getEvent(tx);
      await tx.$queryRaw`SELECT id FROM "Event" WHERE id = 'default' FOR UPDATE`;
      return fn(tx);
    },
    { timeout: 20000, maxWait: 10000 },
  );
}

type Entry = {
  userId: string | null;
  type: LedgerType;
  amountCents: number;
  betId?: string;
  heatId?: string;
  actorId?: string;
  note?: string;
};

async function post(tx: Tx, entries: Entry[]) {
  for (const e of entries) {
    if (e.amountCents === 0) continue;
    await tx.ledgerEntry.create({ data: e });
    if (e.userId) {
      await tx.user.update({
        where: { id: e.userId },
        data: { balanceCents: { increment: e.amountCents } },
      });
    }
  }
}

async function timeline(
  tx: Tx,
  type: string,
  actorId: string | null,
  heatId: string | null,
  payload: Record<string, unknown> = {},
) {
  await tx.timelineEvent.create({
    data: { type, actorId, heatId, payload: payload as Prisma.InputJsonValue },
  });
}

function requireApproved(u: User) {
  if (u.status !== "APPROVED") throw new ActionError("Waiting for approval: an admin needs to approve your sign-up first.", 403);
}
function requireMarshal(u: User) {
  if (u.role !== "MARSHAL" && u.role !== "ADMIN") throw new ActionError("Marshals and admins only.", 403);
}
function requireAdmin(u: User) {
  if (u.role !== "ADMIN") throw new ActionError("Admins only.", 403);
}

async function fresh(tx: Tx, userId: string) {
  const u = await tx.user.findUnique({ where: { id: userId } });
  if (!u) throw new ActionError("User not found", 404);
  return u;
}

/** Everyone pays with the same Revolut reference. */
export function paymentRefFor(_name: string) {
  return "MK26";
}

export { roundLabel };

export function defaultB(heatCount: number) {
  // Spec 4.4 defaults, with the final at 20 (spec 13.2 open item: keeps the
  // default worst case under the €450 budget).
  if (heatCount === 1) return 20;
  if (heatCount === 2) return 15;
  if (heatCount <= 4) return 12;
  return 10;
}

/** Heats of 4, with heats of 3 where numbers don't divide evenly. <= 4 racers is the final. */
export function heatSizes(n: number): number[] {
  if (n <= 4) return [n];
  const h = Math.ceil(n / 4);
  const base = Math.floor(n / h);
  const rem = n % h;
  return Array.from({ length: h }, (_, i) => base + (i < rem ? 1 : 0));
}

function chunk<T>(xs: T[], sizes: number[]): T[][] {
  const out: T[][] = [];
  let i = 0;
  for (const s of sizes) {
    out.push(xs.slice(i, i + s));
    i += s;
  }
  return out;
}

function shuffle<T>(xs: T[]): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

async function ratingsFor(tx: Tx, racerIds: string[]) {
  const iqs = await loadKartIqs(tx);
  return racerIds.map((id) => iqs.get(id)?.rating ?? DEFAULT_RATING);
}

/** Custom races, except any that were called off (those keep their refunded bets, as drafts). */
export const CUSTOM_RACE = { roundId: null, state: { not: "DRAFT" as const } };
/** Heats in a round, or custom races, that count as live on the night. */
export const LIVE_HEAT = { OR: [{ round: { status: "PUBLISHED" as const } }, CUSTOM_RACE] };

export function lineWins(line: BetLine, racerId: string, order: string[], through: number) {
  if (line === "WIN") return order[0] === racerId;
  const isThrough = order.slice(0, through).includes(racerId);
  return line === "PROGRESS" ? isThrough : !isThrough;
}

// ---------- sign-up ----------

export async function join(
  clerkId: string,
  email: string | null,
  input: { displayName: string; isRacer: boolean; racerListEntryId?: string | null; photoData?: string | null },
  makeAdmin: boolean,
) {
  return run(async (tx) => {
    const existing = await tx.user.findUnique({ where: { clerkId } });
    // Pressing the button again is fine: they just carry on to the payment step.
    if (existing) return existing;
    // The account keeps the person's own name; the racer they claim keeps the list name.
    let name = input.displayName.trim().slice(0, 40);
    if (input.racerListEntryId) {
      const entry = await tx.racerListEntry.findUnique({ where: { id: input.racerListEntryId } });
      if (!entry) throw new ActionError("That name isn't on the list.");
      if (!name) name = entry.name;
    }
    if (!name) throw new ActionError("Please enter your name.");
    const ref = paymentRefFor(name);
    const user = await tx.user.create({
      data: {
        clerkId,
        email,
        displayName: name,
        isRacer: input.isRacer,
        claimedRacerId: input.isRacer ? input.racerListEntryId ?? null : null,
        photoData: input.photoData ?? null,
        photoVersion: input.photoData ? 1 : 0,
        paymentRef: ref,
        role: makeAdmin ? "ADMIN" : "USER",
      },
    });
    await timeline(tx, "signup", user.id, null, { name, isRacer: input.isRacer });
    return user;
  });
}

export async function updatePhoto(actor: User, photoData: string | null) {
  if (photoData && photoData.length > 400_000) throw new ActionError("Photo too large.");
  // photoVersion > 0 means "has a photo"; it doubles as the cache-buster in the photo URL.
  await prisma.user.update({
    where: { id: actor.id },
    data: { photoData, photoVersion: photoData ? Math.floor(Date.now() / 1000) % 2_000_000_000 : 0 },
  });
}

/**
 * The name everyone sees for this account and its racer. Null goes back to the usual one. The
 * official racer name and the sign-up name are never touched. An admin can change anyone's.
 */
export async function setChosenName(actor: User, typed: string | null, userId = actor.id) {
  if (userId !== actor.id) requireAdmin(actor);
  const name = typed === null ? null : tidyName(typed);
  if (name !== null) {
    if (name.length < 2 || !/[\p{L}\p{N}]/u.test(name)) throw new ActionError("Enter a name of at least 2 letters.");
    if (name.length > CHOSEN_NAME_MAX) throw new ActionError(`Keep it to ${CHOSEN_NAME_MAX} letters, so it fits on the TV.`);
    if (/^t:/i.test(name)) throw new ActionError('Names can\'t start with "T:". That marks test racers.');
  }
  return run(async (tx) => {
    const me = await tx.user.findUnique({ where: { id: userId } });
    if (!me) throw new ActionError("Account not found.", 404);
    if (name !== null) {
      const [users, racers] = await Promise.all([
        tx.user.findMany({ where: { status: { not: "REJECTED" } } }),
        tx.racerListEntry.findMany({ include: { user: { select: { id: true, status: true, chosenName: true } } } }),
      ]);
      const shown = shownNames(users, racers);
      const taken = [
        ...users.filter((u) => u.id !== userId).flatMap((u) => [u.displayName, shown.person(u)]),
        // Not their own racer's name, nor one they've asked to be linked to.
        ...racers.filter((r) => r.user?.id !== userId && r.id !== me.claimedRacerId).flatMap((r) => [r.name, shown.racer(r, r.user?.status === "APPROVED" ? r.user : null)]),
      ];
      if (taken.some((t) => sameName(t, name))) throw new ActionError("Someone else goes by that name. Pick another.", 409);
    }
    await tx.user.update({ where: { id: userId }, data: { chosenName: name } });
    await timeline(tx, "chosen_name", actor.id, null, { userId, user: me.displayName, from: me.chosenName, to: name });
  });
}

/** A racer with an account is in the draw because of it. A pretend one stops being pretend, and loses the made-up time. */
async function nowLinked(tx: Tx, racerId: string) {
  const r = await tx.racerListEntry.findUniqueOrThrow({ where: { id: racerId } });
  if (r.pretend) await dropTime(tx, racerId);
  await tx.racerListEntry.update({ where: { id: racerId }, data: { drawOverride: null, pretend: false } });
}

async function dropTime(tx: Tx, racerId: string) {
  await tx.timeCorrection.deleteMany({ where: { racerId, status: "PENDING" } });
  await tx.timeTrial.deleteMany({ where: { racerId } });
}

/**
 * Approval = "we got your €25". For a racer it also links the account to a racer
 * on the list: `racer` is a list id, "new" (add them to the list by name), or
 * omitted to use the racer they picked at sign-up.
 *
 * If the admin links them to a racer they didn't pick themselves (they couldn't
 * find their name, say), that racer takes the name on the account. It's the same
 * racer, so heats, Kart IQ and bets carry on. Someone who picked their own racer
 * leaves the list name as it is.
 *
 * `marshal` makes them a marshal, or not, in the same step. Left out, their role
 * stays as it is. An admin always stays an admin.
 */
export async function approveSignup(actor: User, userId: string, racer?: string | null, marshal?: boolean) {
  requireAdmin(actor);
  return run(async (tx) => {
    const ev = await getEvent(tx);
    const u = await fresh(tx, userId);
    let link: string | null = null;
    if (racer === "new") {
      link = (await tx.racerListEntry.create({ data: { name: u.displayName } })).id;
    } else if (racer !== null) {
      link = racer ?? (u.isRacer ? u.claimedRacerId : null);
    }
    if (link) {
      const taken = await tx.user.findFirst({ where: { racerListEntryId: link, id: { not: userId } } });
      if (taken) throw new ActionError(`That racer is already linked to ${taken.displayName}. Pick another or unlink them first.`, 409);
    }
    const res = await tx.user.updateMany({
      where: { id: userId, status: "PENDING" },
      data: { status: "APPROVED", approvedAt: new Date(), racerListEntryId: link, isRacer: link ? true : u.isRacer }, // linking overrides "just betting"
    });
    if (res.count !== 1) throw new ActionError("Already handled by another admin.", 409);
    const role: Role = u.role === "ADMIN" || marshal === undefined ? u.role : marshal ? "MARSHAL" : "USER";
    if (role !== u.role) {
      await tx.user.update({ where: { id: userId }, data: { role } });
      await timeline(tx, "set_role", actor.id, null, { userId, role });
    }
    if (link) await nowLinked(tx, link);
    let renamedFrom: string | undefined;
    if (link && racer !== "new" && link !== u.claimedRacerId) {
      const entry = await tx.racerListEntry.findUnique({ where: { id: link } });
      // Two racers with one name would be impossible to tell apart when betting.
      const clash = await tx.racerListEntry.findFirst({
        where: { id: { not: link }, name: { equals: u.displayName, mode: "insensitive" } },
      });
      if (entry && !clash && entry.name !== u.displayName) {
        await tx.racerListEntry.update({ where: { id: link }, data: { name: u.displayName } });
        renamedFrom = entry.name;
      }
    }
    const charity = ev.signupCents - ev.signupBalanceCents;
    await post(tx, [
      { userId, type: "SIGNUP_BALANCE", amountCents: ev.signupBalanceCents, actorId: actor.id },
      { userId: null, type: "SIGNUP_CHARITY", amountCents: charity, actorId: actor.id, note: `Sign-up ${userId}` },
    ]);
    await timeline(tx, "approve_signup", actor.id, null, { userId, ...(renamedFrom && { renamedFrom, renamedTo: u.displayName }) });
  });
}

export async function rejectSignup(actor: User, userId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const res = await tx.user.updateMany({ where: { id: userId, status: "PENDING" }, data: { status: "REJECTED" } });
    if (res.count !== 1) throw new ActionError("Already handled by another admin.", 409);
    await timeline(tx, "reject_signup", actor.id, null, { userId });
  });
}

/** Rejected by mistake: back to waiting for approval, as if nobody had answered yet. No money moves. */
export async function undoReject(actor: User, userId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const res = await tx.user.updateMany({ where: { id: userId, status: "REJECTED" }, data: { status: "PENDING" } });
    if (res.count !== 1) throw new ActionError("Already handled by another admin.", 409);
    await timeline(tx, "undo_reject", actor.id, null, { userId });
  });
}

/** Link (or unlink, with null) an account to a racer. Pending accounts just change their claim. */
export async function matchRacer(actor: User, userId: string, entryId: string | null) {
  requireAdmin(actor);
  return run(async (tx) => {
    const u = await fresh(tx, userId);
    if (u.status !== "APPROVED") {
      await tx.user.update({ where: { id: userId }, data: { claimedRacerId: entryId, isRacer: entryId ? true : u.isRacer } });
    } else {
      if (entryId) {
        const taken = await tx.user.findFirst({ where: { racerListEntryId: entryId, id: { not: userId } } });
        if (taken) throw new ActionError(`That racer is already linked to ${taken.displayName}.`, 409);
      }
      // Taking someone out of the draw was about their account, so it goes with the link.
      if (u.racerListEntryId && u.racerListEntryId !== entryId) await tx.racerListEntry.updateMany({ where: { id: u.racerListEntryId, drawOverride: false }, data: { drawOverride: null } });
      await tx.user.update({
        where: { id: userId },
        data: { racerListEntryId: entryId, isRacer: entryId ? true : u.isRacer }, // linking overrides "just betting"
      });
      if (entryId) await nowLinked(tx, entryId);
    }
    await timeline(tx, "match_racer", actor.id, null, { userId, entryId });
  });
}

export async function setRacer(actor: User, userId: string, isRacer: boolean) {
  requireAdmin(actor);
  return run(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { isRacer } });
    await timeline(tx, "set_racer", actor.id, null, { userId, isRacer });
  });
}

export type PastUpload = {
  years: number[];
  matched: number;
  added: string[];
  /** New names that look like someone already on the list: probably the same person, spelt differently. */
  similar: { name: string; listed: string[] }[];
};

/**
 * Load past tournaments: a header of years, a "Total racers" row ("~39" = an
 * estimate) and a row of places per racer, blank for a year they missed.
 * Replaces those years. A Kart IQ an admin set by hand stays as it is. Racers who
 * weren't on the list are added, but not to the draw.
 * With `check` nothing is saved; it only says what would happen.
 * Past results are fixed, so nothing in the app calls this: scripts/load-past-results.ts does.
 */
export async function loadPastResults(csv: string, check: boolean): Promise<PastUpload> {
  const parsed = parsePastCsv(csv);
  if ("error" in parsed) throw new ActionError(parsed.error);
  const { tournaments, racers } = parsed;
  const years = tournaments.map((t) => t.year);
  return run(async (tx) => {
    const list = await tx.racerListEntry.findMany();
    const twice = racers.find((r, i) => racers.some((x, j) => j < i && sameName(x.name, r.name)));
    if (twice) throw new ActionError(`${twice.name} is in the file twice.`);
    const rows = racers.map((r) => ({ ...r, found: list.find((e) => sameName(e.name, r.name)) }));
    const ids = rows.flatMap((r) => (r.found ? [r.found.id] : []));
    if (new Set(ids).size !== ids.length) throw new ActionError("Two rows match the same racer on the list.");
    const added = rows.filter((r) => !r.found).map((r) => r.name);
    const rest = list.filter((e) => !ids.includes(e.id));
    const similar = added
      .map((name) => ({ name, listed: similarRacers(name, rest).map((e) => e.name) }))
      .filter((x) => x.listed.length);
    const out = { years, matched: ids.length, added, similar };
    if (check) return out;

    await tx.pastResult.deleteMany({ where: { year: { in: years } } });
    for (const t of tournaments) await tx.pastTournament.upsert({ where: { year: t.year }, create: t, update: t }); // keeps what each raised
    const results: { racerId: string; year: number; place: number }[] = [];
    for (const r of rows) {
      const racerId = r.found?.id ?? (await tx.racerListEntry.create({ data: { name: r.name } })).id;
      results.push(...r.places.map((p) => ({ racerId, ...p })));
    }
    await tx.pastResult.createMany({ data: results });
    await timeline(tx, "past_results", null, null, { years, matched: ids.length, added: added.length });
    return out;
  });
}

/** Add a racer who isn't signing up themselves (typing a new name into a draw or custom race). */
export async function addRacer(actor: User, name: string) {
  requireAdmin(actor);
  const n = name.trim().slice(0, 40);
  if (!n) throw new ActionError("Enter a name.");
  return run(async (tx) => {
    const found = await tx.racerListEntry.findFirst({ where: { name: { equals: n, mode: "insensitive" } }, include: DRAW_USER });
    // Adding a past racer by name means they're racing this year.
    if (found) return inDraw(found) ? found : tx.racerListEntry.update({ where: { id: found.id }, data: { drawOverride: true } });
    const e = await tx.racerListEntry.create({ data: { name: n, drawOverride: true } });
    await timeline(tx, "add_racer", actor.id, null, { name: n });
    return e;
  });
}

export async function updateRacer(actor: User, id: string, data: { name?: string; racing?: boolean }) {
  requireAdmin(actor);
  const name = data.name?.trim().slice(0, 40);
  if (data.name != null && !name) throw new ActionError("Enter a name.");
  await run(async (tx) => {
    const r = await tx.racerListEntry.findUnique({ where: { id }, include: DRAW_USER });
    if (!r) throw new ActionError("Racer not found", 404);
    if (name) await tx.racerListEntry.update({ where: { id }, data: { name } });
    if (typeof data.racing !== "boolean" || data.racing === inDraw(r)) return;
    // Taking a pretend racer out just ends the pretending.
    if (r.pretend) await dropTime(tx, id);
    // Only kept when it differs from what the link says, so later links and unlinks still count.
    const byLink = inDraw({ ...r, drawOverride: null, pretend: false });
    await tx.racerListEntry.update({ where: { id }, data: { pretend: false, drawOverride: data.racing === byLink ? null : data.racing } });
  });
}

const isRating = (v: unknown): v is number => typeof v === "number" && v >= 0 && v <= MAX_KART_IQ;
const hasRaced = async (tx: Tx, racerId: string) => (await tx.pastResult.count({ where: { racerId } })) > 0;

/**
 * After a racer's number changes: open heats nobody has bet on get new odds
 * straight away. Once there's a bet the odds belong to the market, so that heat
 * keeps them.
 */
async function repriceHeats(tx: Tx, racerId: string) {
  // Custom races are left alone: their odds may come from chances typed in by hand.
  const heats = await tx.heat.findMany({
    where: { state: "OPEN", round: { status: "PUBLISHED" }, racerIds: { has: racerId } },
    include: { _count: { select: { bets: true } } },
    orderBy: { number: "asc" },
  });
  const raceNameOf = await loadRaceNamer(tx);
  const repriced: string[] = [];
  const kept: string[] = [];
  for (const h of heats) {
    if (h._count.bets) { kept.push(raceNameOf(h)); continue; }
    const q = L.openingQ(await ratingsFor(tx, h.racerIds), h.b);
    await tx.heat.update({ where: { id: h.id }, data: { q, openingQ: q } });
    repriced.push(raceNameOf(h));
  }
  return { repriced, kept };
}

/** Set a past racer's Kart IQ by hand, or null to go back to the one from their past results. */
export async function setKartIq(actor: User, id: string, value: number | null) {
  requireAdmin(actor);
  if (value !== null && !isRating(value)) throw new ActionError(`Kart IQ goes from 0 to ${MAX_KART_IQ}.`);
  return run(async (tx) => {
    const racer = await tx.racerListEntry.findUnique({ where: { id } });
    if (!racer) throw new ActionError("Racer not found", 404);
    if (!(await hasRaced(tx, id))) throw new ActionError(`${racer.name} is a new racer, so set their odds rating instead.`);
    await tx.racerListEntry.update({ where: { id }, data: { kartIqSet: value } });
    const heats = await repriceHeats(tx, id);
    await timeline(tx, "set_kart_iq", actor.id, null, { name: racer.name, kartIq: value });
    return heats;
  });
}

/**
 * A new racer's odds, on the Kart IQ scale. Only admins see the number; everyone else sees an L plate.
 * `inDraft`: changed while drawing a round, so it replaces what their time trial suggested.
 */
export async function setOddsRating(actor: User, id: string, value: number, inDraft = false) {
  requireAdmin(actor);
  if (!isRating(value)) throw new ActionError(`An odds rating goes from 0 to ${MAX_KART_IQ}.`);
  return run(async (tx) => {
    const racer = await tx.racerListEntry.findUnique({ where: { id } });
    if (!racer) throw new ActionError("Racer not found", 404);
    if (await hasRaced(tx, id)) throw new ActionError(`${racer.name} has raced before, so their odds come from their Kart IQ.`);
    const [s] = inDraft ? await oddsSuggestions(tx, [id]) : [];
    await tx.racerListEntry.update({ where: { id }, data: { oddsRating: value, ...(s?.pending && dealtWith(s)) } });
    const heats = await repriceHeats(tx, id);
    await timeline(tx, "set_odds_rating", actor.id, null, { name: racer.name, oddsRating: value });
    return heats;
  });
}

/** What each new racer's time trial suggests. Racers who have raced before go by their Kart IQ, so they're left out. */
async function oddsSuggestions(tx: Tx, racerIds: string[]) {
  const [trials, racers] = await Promise.all([
    tx.timeTrial.findMany(),
    tx.racerListEntry.findMany({ where: { id: { in: racerIds }, past: { none: {} } } }),
  ]);
  const times = trials.map((t) => t.ms);
  return racers.map((racer) => ({ racer, ...suggestOdds(racer, trialPoints(trials.find((t) => t.racerId === racer.id)?.ms, times)) }));
}
type Suggestion = Awaited<ReturnType<typeof oddsSuggestions>>[number];
/** Remembered with a rating, so the same time never counts twice and a reset can undo it. */
const dealtWith = (s: Suggestion) => ({ trialPoints: s.points, oddsBefore: s.racer.trialPoints === null ? s.racer.oddsRating : s.racer.oddsBefore });

/** Publishing a round takes every suggestion an admin hasn't changed. */
async function applySuggestedOdds(tx: Tx, actor: User, racerIds: string[]) {
  const pending = (await oddsSuggestions(tx, racerIds)).filter((s) => s.pending);
  for (const s of pending) await tx.racerListEntry.update({ where: { id: s.racer.id }, data: { oddsRating: s.suggested, ...dealtWith(s) } });
  const changed = pending.filter((s) => s.suggested !== s.now).map((s) => `${s.racer.name} ${s.now} to ${s.suggested}`);
  if (changed.length) await timeline(tx, "suggested_odds", actor.id, null, { changed });
}

/** With the times gone, ratings go back to what they were before them. */
const undoTrialOdds = async (tx: Tx) => {
  await tx.$executeRaw`UPDATE "RacerListEntry" SET "oddsRating" = "oddsBefore" WHERE "trialPoints" IS NOT NULL`;
  await tx.racerListEntry.updateMany({ data: { oddsBefore: null, trialPoints: null } });
};

export async function deleteRacerEntry(actor: User, id: string) {
  requireAdmin(actor);
  const used = await prisma.heat.count({ where: { racerIds: { has: id }, state: { not: "DRAFT" } } });
  if (used) throw new ActionError("That racer has raced or is in a published heat, so they can't be removed.");
  if (await prisma.pastResult.count({ where: { racerId: id } })) throw new ActionError("That racer has past results, so they can't be removed. Take them out of the draw instead.");
  await prisma.$transaction(async (tx) => {
    const drafts = await tx.heat.findMany({ where: { racerIds: { has: id } } });
    for (const h of drafts) await tx.heat.update({ where: { id: h.id }, data: { racerIds: h.racerIds.filter((x) => x !== id) } });
    await tx.racerListEntry.delete({ where: { id } });
  });
}

// ---------- money ----------

export async function requestTopUp(actor: User, amountCents: number) {
  if (amountCents !== TOP_UP_CENTS) throw new ActionError(`Top-ups are ${euro(TOP_UP_CENTS, { whole: true })}. Refresh the page and try again.`);
  await prisma.topUpRequest.create({ data: { userId: actor.id, amountCents } });
}

export async function topUp(actor: User, userId: string, amountCents: number, requestId?: string) {
  requireAdmin(actor);
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new ActionError("Enter a positive amount.");
  return run(async (tx) => {
    if (requestId) {
      const res = await tx.topUpRequest.updateMany({
        where: { id: requestId, status: "PENDING" },
        data: { status: "DONE", handledById: actor.id, amountCents },
      });
      if (res.count !== 1) throw new ActionError("Already handled by another admin.", 409);
    }
    await post(tx, [{ userId, type: "TOPUP", amountCents, actorId: actor.id }]);
    await timeline(tx, "topup", actor.id, null, { userId, amountCents });
  });
}

export async function dismissTopUp(actor: User, requestId: string) {
  requireAdmin(actor);
  const res = await prisma.topUpRequest.updateMany({
    where: { id: requestId, status: "PENDING" },
    data: { status: "DISMISSED", handledById: actor.id },
  });
  if (res.count !== 1) throw new ActionError("Already handled by another admin.", 409);
}

export async function adjust(actor: User, userId: string | null, amountCents: number, note: string) {
  requireAdmin(actor);
  if (!note.trim()) throw new ActionError("A note is required for adjustments.");
  if (!Number.isInteger(amountCents) || amountCents === 0) throw new ActionError("Enter a non-zero amount.");
  return run(async (tx) => {
    await post(tx, [{ userId, type: "ADJUSTMENT", amountCents, actorId: actor.id, note: note.trim() }]);
    await timeline(tx, "adjustment", actor.id, null, { userId, amountCents, note });
  });
}

export async function setRole(actor: User, userId: string, role: Role) {
  requireAdmin(actor);
  if (userId === actor.id && role !== "ADMIN") {
    const admins = await prisma.user.count({ where: { role: "ADMIN" } });
    if (admins <= 1) throw new ActionError("You're the last admin.");
  }
  return run(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { role } });
    await timeline(tx, "set_role", actor.id, null, { userId, role });
  });
}

function trackName(text: string, what: "track" | "race") {
  const s = String(text).trim();
  if (s.length > TRACK_MAX) throw new ActionError(`The ${what} name can be up to ${TRACK_MAX} characters.`);
  return s;
}

export async function updateSettings(
  actor: User,
  s: {
    revolutUrl?: string;
    targetCents?: number;
    riskBudgetCents?: number;
    stakeButtonsCents?: number[];
    wii1Name?: string;
    wii2Name?: string;
    wii3Name?: string;
    leaderboardBy?: LeaderboardBy;
    trialTrack?: string;
    trialStaffTime?: string; // like "2:14.286"; blank = no line
    tvSeconds?: number;
  },
) {
  requireAdmin(actor);
  if (s.stakeButtonsCents && (s.stakeButtonsCents.length !== 3 || s.stakeButtonsCents.some((x) => !(x > 0))))
    throw new ActionError("Three positive stake amounts, please.");
  if (s.leaderboardBy !== undefined && !["BALANCE", "PROFIT"].includes(s.leaderboardBy))
    throw new ActionError("Rank the leaderboard by balance or by betting profit.");
  if (s.tvSeconds !== undefined && !(Number.isInteger(s.tvSeconds) && s.tvSeconds >= TV_SECONDS_MIN && s.tvSeconds <= TV_SECONDS_MAX))
    throw new ActionError(`Each TV screen can stay up for ${TV_SECONDS_MIN} to ${TV_SECONDS_MAX} seconds, in whole seconds.`);
  const { trialStaffTime, ...rest } = s;
  const data: typeof rest & { trialStaffMs?: number | null } = { ...rest };
  if (trialStaffTime !== undefined) data.trialStaffMs = String(trialStaffTime).trim() ? readTime(String(trialStaffTime)) : null;
  for (const k of ["wii1Name", "wii2Name", "wii3Name"] as const) {
    if (data[k] === undefined) continue;
    data[k] = String(data[k]).trim();
    if (data[k].length > WII_NAME_MAX) throw new ActionError(`Wii names can be up to ${WII_NAME_MAX} characters.`);
  }
  if (data.trialTrack !== undefined) {
    data.trialTrack = trackName(data.trialTrack, "track");
  }
  return run(async (tx) => {
    const names = wiiNames(await tx.event.update({ where: { id: "default" }, data }));
    if (new Set(WIIS.map((s) => names[s].toLowerCase())).size < WIIS.length) throw new ActionError("Give each Wii a different name.");
    await timeline(tx, "settings", actor.id, null, s);
  });
}

// ---------- time trials ----------

async function timesOpen(tx: Tx) {
  const { status } = await getEvent(tx);
  if (status === "PRE_EVENT") throw new ActionError("Time trials haven't started yet.", 409);
  if (status !== "SETUP" || await tx.round.count({ where: { number: 1, status: "PUBLISHED" } }))
    throw new ActionError("Time trials are over: Round 1 has been drawn.", 409);
}

function readTime(text: string) {
  const ms = parseTime(text);
  if (ms === null) throw new ActionError("That time doesn't look right. Type it like 1:20.859.");
  return ms;
}

/** Any approved person can log any racer's time. One go each: after that it's a correction. */
export async function submitTime(actor: User, racerId: string, text: string) {
  const ms = readTime(text);
  return run(async (tx) => {
    requireApproved(await fresh(tx, actor.id));
    await timesOpen(tx);
    const racer = await tx.racerListEntry.findUnique({ where: { id: racerId }, include: { timeTrial: true, ...DRAW_USER } });
    if (!racer || !inDraw(racer)) throw new ActionError("That racer isn't racing this year.");
    if (racer.timeTrial)
      throw new ActionError(`${racerLabel(racer)} already has a time: ${formatTime(racer.timeTrial.ms)}. Tap it to suggest a correction.`, 409);
    await tx.timeTrial.create({ data: { racerId, ms, enteredById: actor.id } });
    await timeline(tx, "time_trial", actor.id, null, { racer: racerLabel(racer), time: formatTime(ms), by: actor.displayName });
    return { ms };
  });
}

/** Anyone's correction waits for a marshal or admin. Their own goes straight in. */
export async function correctTime(actor: User, racerId: string, text: string) {
  const ms = readTime(text);
  return run(async (tx) => {
    const a = await fresh(tx, actor.id);
    requireApproved(a);
    await timesOpen(tx);
    const t = await tx.timeTrial.findUnique({ where: { racerId }, include: { racer: true } });
    if (!t) throw new ActionError("That racer has no time to correct yet.", 409);
    if (t.ms === ms) throw new ActionError(`${racerLabel(t.racer)}'s time is already ${formatTime(ms)}.`);
    if (await tx.timeCorrection.count({ where: { racerId, ms, status: "PENDING" } }))
      throw new ActionError("Someone has already suggested that time. It's waiting for a marshal or admin.", 409);
    const now = a.role === "MARSHAL" || a.role === "ADMIN";
    await tx.timeCorrection.create({
      data: { racerId, ms, submittedById: a.id, status: now ? "APPROVED" : "PENDING", handledById: now ? a.id : null },
    });
    if (now) await tx.timeTrial.update({ where: { racerId }, data: { ms } });
    await timeline(tx, now ? "time_corrected" : "time_correction", a.id, null, {
      racer: racerLabel(t.racer), from: formatTime(t.ms), to: formatTime(ms), by: a.displayName,
    });
    return { approved: now };
  });
}

export async function handleCorrection(actor: User, id: string, approve: boolean) {
  requireMarshal(actor);
  return run(async (tx) => {
    await timesOpen(tx);
    const c = await tx.timeCorrection.findUnique({ where: { id }, include: { racer: { include: { timeTrial: true } } } });
    if (c?.status !== "PENDING" || !c.racer.timeTrial) throw new ActionError("That correction has already been handled.", 409);
    await tx.timeCorrection.update({ where: { id }, data: { status: approve ? "APPROVED" : "REJECTED", handledById: actor.id } });
    if (approve) await tx.timeTrial.update({ where: { racerId: c.racerId }, data: { ms: c.ms } });
    await timeline(tx, approve ? "time_corrected" : "time_correction_rejected", actor.id, null, {
      racer: racerLabel(c.racer), from: formatTime(c.racer.timeTrial.ms), to: formatTime(c.ms), by: actor.displayName,
    });
  });
}

/** For a time logged against the wrong racer. They can then set one. */
export async function removeTime(actor: User, racerId: string) {
  requireMarshal(actor);
  return run(async (tx) => {
    await timesOpen(tx);
    const t = await tx.timeTrial.findUnique({ where: { racerId }, include: { racer: true } });
    if (!t) throw new ActionError("That time is already gone.", 409);
    await tx.timeCorrection.deleteMany({ where: { racerId, status: "PENDING" } });
    await tx.timeTrial.delete({ where: { racerId } });
    await timeline(tx, "time_removed", actor.id, null, { racer: racerLabel(t.racer), time: formatTime(t.ms), by: actor.displayName });
  });
}

/** Everyone in the draw, fastest first, and the sudden death races if they've been set up. */
async function trialField(tx: Tx) {
  const racers = (await tx.racerListEntry.findMany({ include: { timeTrial: true, ...DRAW_USER } })).filter(inDraw);
  const field = standings(racers.map((r) => ({ id: r.id, name: racerLabel(r), ms: r.timeTrial?.ms ?? null, at: r.timeTrial?.createdAt ?? null })));
  const races = await tx.heat.findMany({
    where: { suddenDeath: true },
    include: { results: { where: { superseded: false, approvedAt: { not: null } } } },
  });
  return { field, races };
}

function requireAllTimes(field: { name: string; ms: number | null }[]) {
  const missing = field.filter((r) => r.ms === null).map((r) => r.name);
  if (missing.length)
    throw new ActionError(`Still no time for ${missing.join(", ")}. Add their times, or untick In the draw on their profile if they're not racing.`);
}

/** Sudden death is drafted, edited and published like any round. It's round 0, so it comes before Round 1. */
export const SD_ROUND = 0;

/** Everyone in the draw who isn't in a sudden death race goes straight through, plus 1 or 2 from each race. */
async function requireRoom(tx: Tx, races: { racerIds: string[]; through: number }[]) {
  const inRaces = races.flatMap((h) => h.racerIds);
  if (new Set(inRaces).size !== inRaces.length) throw new ActionError("A racer is in two sudden death races.");
  const through = (await trialField(tx)).field.filter((r) => !inRaces.includes(r.id)).length;
  if (races.some((h) => h.racerIds.length <= h.through)) throw new ActionError("Each sudden death race needs more racers than go through.");
  const places = races.reduce((s, h) => s + h.through, 0);
  if (through + places > BRACKET)
    throw new ActionError(`That's ${through} straight through plus ${places} from sudden death, for ${BRACKET} places. Put more racers in sudden death, or send fewer through.`);
}

function requireNotStarted(races: { state: string }[]) {
  if (races.some((h) => h.state !== "OPEN" && h.state !== "DRAFT"))
    throw new ActionError("A sudden death race has already started. Edit the others one at a time instead.", 409);
}

async function refundRaces(tx: Tx, races: { id: string }[], actorId: string) {
  const bets = await tx.bet.findMany({ where: { heatId: { in: races.map((h) => h.id) }, status: "OPEN" } });
  for (const b of bets) await refundBet(tx, b.id, actorId, "REFUNDED");
  return bets.length;
}

/**
 * Drafts sudden death: the slowest racers in random races, as few as possible (lib/timeTrial.ts, plan).
 * Every race starts with the same race name (track); the draft can change each one.
 */
export async function setUpSuddenDeath(actor: User, name = "") {
  requireAdmin(actor);
  const track = trackName(name, "race");
  return run(async (tx) => {
    await timesOpen(tx);
    const { field, races } = await trialField(tx);
    const c = cut(field.length);
    if (!c.races) throw new ActionError(`No sudden death needed: ${field.length} racers, and ${BRACKET} go into the bracket.`);
    requireAllTimes(field);
    requireNotStarted(races);
    await refundRaces(tx, races, actor.id);
    const before = await tx.round.findUnique({ where: { number: SD_ROUND } });
    await tx.heat.deleteMany({ where: { id: { in: races.map((h) => h.id) } } });
    await tx.round.deleteMany({ where: { number: SD_ROUND } });
    const drawn = plan(field.length);
    const groups = chunk(shuffle(field.slice(c.through).map((r) => r.id)), drawn.map((r) => r.racers));
    await tx.round.create({
      data: {
        number: SD_ROUND,
        wiis: before?.wiis ?? defaultWiis(SD_ROUND),
        heats: { create: groups.map((racerIds, k) => ({ number: k + 1, suddenDeath: true, through: drawn[k].through, track, racerIds, b: 10, state: "DRAFT" as const })) },
      },
    });
    await fillWiis(tx);
    await timeline(tx, "draft_sudden_death", actor.id, null, { races: groups.length });
  });
}

/** Take published sudden death back to a draft to change anything about it. Its bets are refunded. */
export async function reopenSuddenDeath(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    await timesOpen(tx);
    const round = await tx.round.findUnique({ where: { number: SD_ROUND }, include: { heats: true } });
    if (!round || round.status !== "PUBLISHED") throw new ActionError("Sudden death isn't published.", 409);
    requireNotStarted(round.heats);
    const refunded = await refundRaces(tx, round.heats, actor.id);
    await tx.heat.updateMany({ where: { roundId: round.id }, data: { state: "DRAFT", wiiSlot: "NONE", forWii: null } });
    await tx.round.update({ where: { id: round.id }, data: { status: "DRAFT", publishedAt: null } });
    await fillWiis(tx);
    await timeline(tx, "reopen_sudden_death", actor.id, null, { refunded });
  });
}

/** Throw a sudden death draft away. */
export async function discardSuddenDeath(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    const gone = await tx.round.deleteMany({ where: { number: SD_ROUND, status: "DRAFT" } });
    if (!gone.count) throw new ActionError("There's no sudden death draft.", 409);
    await timeline(tx, "discard_sudden_death", actor.id, null, {});
  });
}

/** Who goes into the Round 1 draw, fastest first: the fastest, plus whoever got through sudden death. */
async function qualifiers(tx: Tx): Promise<{ id: string; ms: number | null }[]> {
  const { field, races } = await trialField(tx);
  if (field.length < 2) throw new ActionError("The draw needs at least 2 racers. Approve sign-ups and link them to their racer first, or start a test run in Admin > Night.");
  if (field.length <= BRACKET) return field;
  // Someone an admin put straight into sudden death doesn't need a time.
  requireAllTimes(field.filter((r) => !races.some((h) => h.racerIds.includes(r.id))));
  if (!races.length) throw new ActionError(`${field.length} racers is more than ${BRACKET}. Draft and publish sudden death first.`);
  if (races.some((h) => h.state !== "APPROVED" || !h.results[0])) throw new ActionError("Every sudden death race needs an approved result first.");
  const inSuddenDeath = new Set(races.flatMap((h) => h.racerIds));
  const won = new Set(races.flatMap((h) => h.results[0].order.slice(0, h.through)));
  const ids = field.filter((r) => !inSuddenDeath.has(r.id) || won.has(r.id));
  if (ids.length > BRACKET)
    throw new ActionError(`That's ${ids.length} racers for ${BRACKET} places. Untick In the draw on someone's profile if they're not racing.`);
  return ids;
}

// ---------- rounds ----------

async function previousRoundState(tx: Tx) {
  const rounds = await tx.round.findMany({ where: { number: { gt: SD_ROUND } }, orderBy: { number: "asc" }, include: { heats: true } });
  const published = rounds.filter((r) => r.status === "PUBLISHED");
  const last = published[published.length - 1];
  const draft = rounds.find((r) => r.status === "DRAFT");
  return { rounds, last, draft };
}

/**
 * Drafts the next round. Round 1 puts one top seed (the fastest in the time trial) in each heat and draws everyone
 * else at random. After that each race gets two winners and two seconds, avoiding rematches (lib/progression.ts).
 */
export async function draftRound(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    const { last, draft } = await previousRoundState(tx);
    let groups: string[][];
    let number: number;
    if (!last) {
      number = 1;
      const field = await qualifiers(tx);
      groups = drawSeeded(field.map((r) => r.id), field.filter((r) => r.ms !== null).length, heatSizes(field.length), shuffle);
    } else {
      if (last.heats.length === 1) throw new ActionError("The final has been published. No more rounds.");
      if (last.heats.some((h) => h.state !== "APPROVED"))
        throw new ActionError("Every heat in the previous round must be Approved first.");
      number = last.number + 1;
      const orders: string[][] = [];
      const heats = last.heats.slice().sort((a, b) => a.number - b.number);
      for (const h of heats) {
        const res = await tx.result.findFirst({
          where: { heatId: h.id, superseded: false, approvedAt: { not: null } },
          orderBy: { version: "desc" },
        });
        if (!res) throw new ActionError(`${raceNames(last).get(h.id)} has no approved result.`);
        orders.push(res.order);
      }
      const raced = await tx.heat.findMany({ where: { round: { status: "PUBLISHED" } }, select: { racerIds: true } });
      groups = drawNext(orders, raced.map((h) => h.racerIds), shuffle);
    }
    if (draft) await tx.round.delete({ where: { id: draft.id } });
    const maxHeat = await tx.heat.aggregate({ _max: { number: true }, where: { round: { status: "PUBLISHED", number: { gt: SD_ROUND } } } });
    // Note: custom and sudden death races don't take a heat number.
    const start = (maxHeat._max.number ?? 0) + 1;
    const b = defaultB(groups.length);
    const round = await tx.round.create({
      data: {
        number,
        wiis: draft?.wiis ?? defaultWiis(number), // a redraw keeps what was ticked
        heats: {
          create: groups.map((g, i) => ({ number: start + i, racerIds: g, b, state: "DRAFT" as const })),
        },
      },
    });
    await timeline(tx, "draft_round", actor.id, null, { number });
    return round;
  });
}

export async function saveDraft(actor: User, roundId: string, heats: { id: string; racerIds: string[]; b: number; through?: number; track?: string }[], wiis?: string[]) {
  requireAdmin(actor);
  return run(async (tx) => {
    const round = await tx.round.findUnique({ where: { id: roundId }, include: { heats: true } });
    if (!round || round.status !== "DRAFT") throw new ActionError("Round is not a draft.");
    const after = heats.flatMap((h) => h.racerIds);
    if (new Set(after).size !== after.length) throw new ActionError("A racer appears in two heats.");
    for (const h of heats) {
      if (h.racerIds.length > 4) throw new ActionError("A heat can have at most 4 racers.");
      if (!(h.b >= 1 && h.b <= 200)) throw new ActionError("b must be between 1 and 200.");
      if (h.through != null && h.through !== 1 && h.through !== 2) throw new ActionError("1 or 2 racers can go through.");
    }
    // Any round can add, drop or move racers (the admin has the final say).
    const known = await tx.racerListEntry.count({ where: { id: { in: after } } });
    if (known !== after.length) throw new ActionError("Every racer must be on the racer list.");
    for (const h of heats) {
      await tx.heat.update({ where: { id: h.id }, data: { racerIds: h.racerIds, b: h.b, ...(round.number === SD_ROUND ? { through: h.through, track: h.track === undefined ? undefined : trackName(h.track, "race") } : {}) } });
    }
    if (wiis) await tx.round.update({ where: { id: roundId }, data: { wiis: chosenWiis(wiis) } });
    // Drop empty heats.
    await tx.heat.deleteMany({ where: { roundId, racerIds: { isEmpty: true } } });
  });
}

export async function addDraftHeat(actor: User, roundId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const round = await tx.round.findUnique({ where: { id: roundId }, include: { heats: true } });
    if (!round || round.status !== "DRAFT") throw new ActionError("Round is not a draft.");
    const max = Math.max(0, ...round.heats.map((h) => h.number));
    await tx.heat.create({
      data: { roundId, number: max + 1, racerIds: [], b: round.heats[0]?.b ?? 10, state: "DRAFT", suddenDeath: round.number === SD_ROUND, track: round.heats[0]?.track ?? "" },
    });
  });
}

export async function publishRound(actor: User, roundId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const round = await tx.round.findUnique({ where: { id: roundId }, include: { heats: true } });
    if (!round || round.status !== "DRAFT") throw new ActionError("Round is not a draft.");
    const isSd = round.number === SD_ROUND;
    // Round 1's draft already checked sudden death, if there was one.
    const prev = round.number > 1 ? await tx.round.findFirst({ where: { number: round.number - 1 }, include: { heats: true } }) : null;
    if (prev && prev.heats.some((h) => h.state !== "APPROVED"))
      throw new ActionError("Every heat in the previous round must be Approved first.");
    const heats = round.heats.filter((h) => h.racerIds.length > 0).sort((a, b) => a.number - b.number);
    for (const [i, h] of heats.entries()) if (h.racerIds.length < 2) throw new ActionError(`${raceName({ number: round.number, count: heats.length }, i)} needs at least 2 racers.`);
    if (isSd) {
      await timesOpen(tx);
      if (!heats.length) throw new ActionError("Add a race first.");
      await requireRoom(tx, heats);
      // Sudden death goes to the front of Up next.
      const first = ((await tx.heat.aggregate({ _min: { wiiOrder: true } }))._min.wiiOrder ?? 0) - heats.length;
      for (const [i, h] of heats.entries())
        await tx.heat.update({ where: { id: h.id }, data: { label: raceName({ number: SD_ROUND, count: heats.length }, i), wiiOrder: first + i } });
    }
    await applySuggestedOdds(tx, actor, heats.flatMap((h) => h.racerIds));
    for (const h of heats) {
      const ratings = await ratingsFor(tx, h.racerIds);
      const q = L.openingQ(ratings, h.b);
      await tx.heat.update({ where: { id: h.id }, data: { state: "OPEN", q, openingQ: q } });
    }
    await tx.round.update({ where: { id: roundId }, data: { status: "PUBLISHED", publishedAt: new Date() } });
    // Too late for a sudden death nobody published.
    if (round.number === 1) {
      await tx.round.deleteMany({ where: { number: SD_ROUND, status: "DRAFT" } });
      // The heats are what the night was waiting for: betting and racing open with them.
      if (beforeNight((await getEvent(tx)).status)) await tx.event.update({ where: { id: "default" }, data: { status: "LIVE" } });
    }
    await fillWiis(tx);
    await timeline(tx, "publish_round", actor.id, null, { number: round.number, heats: heats.length });
  });
}

/**
 * Cancel the latest published round: it goes back to a draft to redraw, edit and publish again.
 * Every bet on it is refunded in full. Heats already raced count too: their results are
 * thrown away and their winnings taken back, so balances can go negative (as with an edited result).
 */
export async function cancelRound(actor: User, roundId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    if ((await getEvent(tx)).status === "NIGHT_OVER") throw new ActionError("The night is over, so rounds can't be cancelled.", 409);
    const round = await tx.round.findUnique({ where: { id: roundId }, include: { heats: true } });
    if (!round || round.status !== "PUBLISHED" || round.number === SD_ROUND) throw new ActionError("That round isn't published any more.", 409);
    if (await tx.round.count({ where: { number: { gt: round.number }, status: "PUBLISHED" } }))
      throw new ActionError("A later round is published. Cancel that one first.", 409);
    const heatIds = round.heats.map((h) => h.id);
    const raced = round.heats.filter((h) => h.state === "APPROVED");
    for (const h of raced) await reverseSettlement(tx, h.id, actor.id);
    await tx.bet.updateMany({ where: { heatId: { in: heatIds }, status: { in: ["WON", "LOST"] } }, data: { status: "OPEN", payoutCents: 0, settledAt: null } });
    const refunded = await refundRaces(tx, round.heats, actor.id);
    await tx.result.deleteMany({ where: { heatId: { in: heatIds } } }); // the order stays in the timeline
    // A draft of the next round came from these results.
    await tx.round.deleteMany({ where: { number: { gt: round.number }, status: "DRAFT" } });
    await tx.heat.updateMany({ where: { roundId }, data: { state: "DRAFT", wiiSlot: "NONE", forWii: null, wiiOrder: 0, lockedById: null, lockedAt: null } });
    await tx.round.update({ where: { id: roundId }, data: { status: "DRAFT", publishedAt: null } });
    // Nothing in the bracket any more, so it's time trials again until Round 1 is republished.
    if (round.number === 1) await tx.event.update({ where: { id: "default" }, data: { status: "SETUP" } });
    await fillWiis(tx);
    await timeline(tx, "cancel_round", actor.id, null, {
      label: roundLabel(round.heats.length, round.number), refunded, raced: raced.length, heatIds,
    });
    return { refunded, raced: raced.length };
  });
}

/**
 * Move racers between the heats of a published round (or sudden death) that haven't started,
 * all in one go. Started and finished heats stay as they are. Only the heats that change
 * have their bets refunded and their odds reset.
 */
export async function moveRacers(actor: User, roundId: string, heats: { id: string; racerIds: string[] }[]) {
  requireAdmin(actor);
  return run(async (tx) => {
    const round = await tx.round.findUnique({ where: { id: roundId }, include: { heats: true } });
    if (!round || round.status !== "PUBLISHED") throw new ActionError("That round isn't published any more.", 409);
    const isSd = round.number === SD_ROUND;
    const unit = isSd ? "Race" : "Heat";
    const next = round.heats.map((h) => ({ ...h, racerIds: heats.find((x) => x.id === h.id)?.racerIds ?? h.racerIds }));
    // The order within a heat doesn't matter, so only who's in it counts as a change.
    const same = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));
    const changed = next.filter((h) => !same(h.racerIds, round.heats.find((x) => x.id === h.id)!.racerIds));
    if (!changed.length) throw new ActionError("Nobody has moved.");
    const names = raceNames(round);
    for (const h of changed) {
      if (h.state !== "OPEN") throw new ActionError(`${names.get(h.id)} has started, so its racers can't be moved.`, 409);
      if (h.racerIds.length < 2 || h.racerIds.length > 4) throw new ActionError(`${names.get(h.id)} needs 2 to 4 racers.`);
    }
    const all = next.flatMap((h) => h.racerIds);
    if (new Set(all).size !== all.length) throw new ActionError(`A racer is in two ${unit.toLowerCase()}s.`);
    if ((await tx.racerListEntry.count({ where: { id: { in: all } } })) !== all.length) throw new ActionError("Every racer must be on the racer list.");
    if (isSd) {
      await timesOpen(tx);
      await requireRoom(tx, next);
    }
    const refunded = await refundRaces(tx, changed, actor.id);
    for (const h of changed) {
      const q = L.openingQ(await ratingsFor(tx, h.racerIds), h.b);
      await tx.heat.update({ where: { id: h.id }, data: { racerIds: h.racerIds, q, openingQ: q } });
      await timeline(tx, "edit_heat", actor.id, h.id, { racerIds: h.racerIds });
    }
    return { refunded, heats: changed.length };
  });
}

/** Admin swaps racers in a published heat: all its bets are refunded (spec 9.3). */
export async function editPublishedHeat(actor: User, heatId: string, racerIds: string[]) {
  requireAdmin(actor);
  return run(async (tx) => {
    const heat = await tx.heat.findUnique({ where: { id: heatId } });
    if (!heat) throw new ActionError("Heat not found", 404);
    if (heat.state !== "OPEN" && heat.state !== "LOCKED")
      throw new ActionError("Only open or locked heats can be edited. Edit the result instead.");
    if (racerIds.length < 2 || racerIds.length > 4 || new Set(racerIds).size !== racerIds.length)
      throw new ActionError("A heat needs 2 to 4 different racers.");
    if ((await tx.racerListEntry.count({ where: { id: { in: racerIds } } })) !== racerIds.length)
      throw new ActionError("Every racer must be on the racer list.");
    if (heat.suddenDeath) {
      const others = await tx.heat.findMany({ where: { suddenDeath: true, id: { not: heatId } }, select: { racerIds: true, through: true } });
      await requireRoom(tx, [...others, { racerIds, through: heat.through }]);
    }
    const bets = await tx.bet.findMany({ where: { heatId, status: "OPEN" } });
    for (const b of bets) await refundBet(tx, b.id, actor.id, "REFUNDED");
    const ratings = await ratingsFor(tx, racerIds);
    const q = L.openingQ(ratings, heat.b);
    await tx.heat.update({ where: { id: heatId }, data: { racerIds, q, openingQ: q } });
    await timeline(tx, "edit_heat", actor.id, heatId, { racerIds, refunded: bets.length });
  });
}

// ---------- wiis ----------
// Each Wii shows one race. An approved race stays on its Wii (results linger)
// until a marshal or admin taps Done. Then the next heat in the shared Up next
// queue drops onto that Wii automatically, if the round uses that Wii. The queue
// is every published, unapproved race that isn't on a Wii, by wiiOrder then heat number.
//
// A round uses the Wiis ticked for it (Round.wiis). A custom race can go on any
// other Wii too, or wait for one (Heat.forWii). When it's done nothing else loads
// there, so that Wii drops off the TV and the tabs, by itself after 2 minutes.

const QUEUED = { ...LIVE_HEAT, wiiSlot: { in: ["NONE" as const, "UP_NEXT" as const] }, NOT: { state: "APPROVED" as const } };
const inOrder = <T extends { wiiOrder: number; number: number }>(heats: T[]) => heats.sort((a, b) => a.wiiOrder - b.wiiOrder || a.number - b.number);

/** The shared queue. Races waiting for one particular Wii aren't in it. */
export async function upNextQueue(tx: Tx | typeof prisma = prisma) {
  return inOrder(await tx.heat.findMany({ where: { ...QUEUED, forWii: null } }));
}

/** The latest published round decides which Wiis load heats by themselves. */
const currentRound = (tx: Tx | typeof prisma) => tx.round.findFirst({ where: { status: "PUBLISHED" }, orderBy: { number: "desc" } });
export const wiisFor = (round: { wiis: string[] } | null | undefined): Wii[] => (round ? pickWiis(round.wiis) : defaultWiis(SD_ROUND));

function chosenWiis(slots: string[]): Wii[] {
  const wiis = pickWiis(Array.isArray(slots) ? slots : []);
  if (!wiis.length) throw new ActionError("Tick at least one Wii.");
  return wiis;
}

const onWii = (tx: Tx, slot: Wii) => tx.heat.findFirst({ where: { wiiSlot: slot } });
const underWay = (h: { state: string } | null) => h?.state === "LOCKED" || h?.state === "TENTATIVE";
const frontOfQueue = async (tx: Tx) => ((await tx.heat.aggregate({ _min: { wiiOrder: true } }))._min.wiiOrder ?? 0) - 1;

/** Load every empty Wii: a race waiting for that one first, then the shared queue if the round uses it. `skip`: just taken off, so not that one. */
async function fillWiis(tx: Tx, skip?: string) {
  const inUse = wiisFor(await currentRound(tx));
  for (const slot of WIIS) {
    if (await onWii(tx, slot)) continue;
    const [waiting] = inOrder(await tx.heat.findMany({ where: { ...QUEUED, forWii: slot } }));
    const next = waiting ?? (inUse.includes(slot) ? (await upNextQueue(tx)).find((h) => h.id !== skip) : undefined);
    if (!next) continue;
    await tx.heat.update({ where: { id: next.id }, data: { wiiSlot: slot, forWii: null } });
    await timeline(tx, "wii", null, next.id, { slot, auto: true });
  }
}

/** Change which Wiis the current round uses. Heats that haven't started come off an unticked one; a race under way finishes there. */
export async function setRoundWiis(actor: User, slots: string[]) {
  requireAdmin(actor);
  const wiis = chosenWiis(slots);
  return run(async (tx) => {
    const round = await currentRound(tx);
    if (!round) throw new ActionError("Publish a round first. You pick its Wiis when you do.", 409);
    await tx.round.update({ where: { id: round.id }, data: { wiis } });
    const off = await tx.heat.findMany({ where: { wiiSlot: { in: WIIS.filter((s) => !wiis.includes(s)) }, state: "OPEN", roundId: { not: null } } });
    // Last one first, so they keep their order at the front.
    for (const h of inOrder(off).reverse()) await tx.heat.update({ where: { id: h.id }, data: { wiiSlot: "NONE", wiiOrder: await frontOfQueue(tx) } });
    await timeline(tx, "round_wiis", actor.id, null, { wiis });
    await fillWiis(tx);
  });
}

/** Marshal or admin clears a finished race off a Wii; the next one loads. */
export async function dismissWii(actor: User, slot: Wii) {
  requireMarshal(actor);
  if (!isWii(slot)) throw new ActionError("Pick a Wii.");
  return run(async (tx) => {
    const heat = await onWii(tx, slot);
    if (!heat) throw new ActionError("Nothing on that Wii.");
    if (heat.state !== "APPROVED") throw new ActionError("Approve the result before clearing this Wii.");
    await tx.heat.update({ where: { id: heat.id }, data: { wiiSlot: "DONE" } });
    await timeline(tx, "wii_done", actor.id, heat.id, { slot });
    await fillWiis(tx);
  });
}

/** Results nobody cleared come off any Wii the round isn't using. Called when the board is read, as nothing else runs on a timer. */
export async function clearStaleWiis() {
  return run(async (tx) => {
    const inUse = wiisFor(await currentRound(tx));
    const done = await tx.heat.findMany({ where: { wiiSlot: { in: [...WIIS] }, state: "APPROVED" }, include: { results: { where: { superseded: false } } } });
    const stale = done.filter((h) => isStale({ ...h, approvedAt: h.results[0]?.approvedAt ?? null }, inUse));
    for (const h of stale) {
      await tx.heat.update({ where: { id: h.id }, data: { wiiSlot: "DONE" } });
      await timeline(tx, "wii_done", null, h.id, { slot: h.wiiSlot, auto: true });
    }
    if (stale.length) await fillWiis(tx);
  });
}

/**
 * Put a queued race on a Wii. A race there that hasn't started goes back to the front of the queue
 * (a custom race waits for the same Wii instead), and a finished one is done. One under way stays put.
 */
async function placeOnWii(tx: Tx, heatId: string, slot: Wii) {
  const prev = await onWii(tx, slot);
  if (prev?.state === "LOCKED") throw new ActionError("Race marked started. Unlock it first to swap it out.", 409);
  if (prev?.state === "TENTATIVE") throw new ActionError("Race result is in. Approve it first to swap it out.", 409);
  if (prev)
    await tx.heat.update({
      where: { id: prev.id },
      data: prev.state === "APPROVED" ? { wiiSlot: "DONE" } : { wiiSlot: "NONE", wiiOrder: await frontOfQueue(tx), forWii: prev.roundId ? null : slot },
    });
  await tx.heat.update({ where: { id: heatId }, data: { wiiSlot: slot, forWii: null } });
}

/**
 * Admin override: put a race on any Wii, or back in the queue. A race that's already on a Wii
 * trades places with whatever is on the other one, whatever state they're in, so a mix-up
 * can always be put right.
 */
export async function setWii(actor: User, heatId: string, slot: WiiSlot) {
  requireAdmin(actor);
  return run(async (tx) => {
    const heat = await tx.heat.findFirst({ where: { ...LIVE_HEAT, id: heatId } });
    if (!heat) throw new ActionError("That race isn't on any more.", 409);
    const from = isWii(heat.wiiSlot) ? heat.wiiSlot : null;
    if (from === slot) return;
    let skip: string | undefined;
    if (isWii(slot)) {
      if (from) {
        const other = await onWii(tx, slot);
        if (other) await tx.heat.update({ where: { id: other.id }, data: { wiiSlot: from } });
        await tx.heat.update({ where: { id: heatId }, data: { wiiSlot: slot } });
      } else {
        if (heat.state === "APPROVED") throw new ActionError("That race is finished.", 409);
        await placeOnWii(tx, heatId, slot);
      }
    } else if (slot === "UP_NEXT") {
      if (underWay(heat)) throw new ActionError("That race has started. Unlock it first.", 409);
      if (heat.state === "APPROVED") throw new ActionError("That race is finished.", 409);
      await tx.heat.update({ where: { id: heatId }, data: { wiiSlot: "NONE", forWii: null, wiiOrder: await frontOfQueue(tx) } });
      if (from) skip = heatId;
    } else throw new ActionError("Pick a Wii or Up next.");
    await timeline(tx, "wii", actor.id, heatId, { slot });
    await fillWiis(tx, skip);
  });
}

/**
 * Marshal or admin swaps a queued heat onto a Wii. `outHeatId` is the heat they
 * saw on that Wii (null if empty), so a stale screen can't push off another one.
 * A heat that is racing or waiting on its result can't be swapped out.
 */
export async function swapHeatIn(actor: User, heatId: string, slot: Wii, outHeatId: string | null) {
  requireMarshal(actor);
  if (!isWii(slot)) throw new ActionError("Pick a Wii.");
  return run(async (tx) => {
    const { status } = await getEvent(tx);
    const heat = await tx.heat.findFirst({ where: { ...LIVE_HEAT, id: heatId } });
    if (status === "NIGHT_OVER" || (heat && !canRace(status, heat))) throw new ActionError("Heats can only be swapped in while the night is on.");
    if (!heat || heat.state !== "OPEN") throw new ActionError("This heat isn't open.", 409);
    if (isWii(heat.wiiSlot)) throw new ActionError("This heat is already on a Wii.", 409);
    if (((await onWii(tx, slot))?.id ?? null) !== outHeatId) throw new ActionError("That Wii has just changed. Check it and try again.", 409);
    await placeOnWii(tx, heatId, slot);
    await timeline(tx, "wii", actor.id, heatId, { slot, swappedOut: outHeatId });
  });
}

/** Admin reorders the Up next queue: move a heat one place up or down. */
export async function moveInQueue(actor: User, heatId: string, dir: -1 | 1) {
  requireAdmin(actor);
  return run(async (tx) => {
    const q = await upNextQueue(tx);
    const i = q.findIndex((h) => h.id === heatId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= q.length) return;
    [q[i], q[j]] = [q[j], q[i]];
    for (const [k, h] of q.entries()) await tx.heat.update({ where: { id: h.id }, data: { wiiOrder: k * 10 } });
  });
}

// ---------- custom races ----------

export type CustomRaceInput = {
  label: string;
  /** Racers on the list, or "new:0", "new:1"... for the ones in `newRacers`. */
  racerIds: string[];
  newRacers?: { name: string; oddsRating: number }[];
  chances?: (number | null)[] | null;
  noBets?: boolean;
  b?: number;
  place: Wii | "UP_NEXT";
};

/**
 * A race outside the bracket (tie-breaker, knockout, anything), once Round 1 is out. It works like a
 * heat, but its result doesn't feed the bracket. `chances` are % chance of
 * winning per racer (any scale; blank = use ratings). `place` puts it on a Wii now, or next on it
 * if a race there has started, or at the front of Up next.
 */
export async function createCustomRace(actor: User, input: CustomRaceInput) {
  requireAdmin(actor);
  const label = input.label.trim().slice(0, 40) || "Custom race";
  if (input.racerIds.length < 2 || input.racerIds.length > 4 || new Set(input.racerIds).size !== input.racerIds.length)
    throw new ActionError("A race needs 2 to 4 different racers.");
  const { place } = input;
  if (!isWii(place) && place !== "UP_NEXT") throw new ActionError("Pick a Wii or Up next.");
  const b = input.b ?? 10;
  if (!(b >= 1 && b <= 200)) throw new ActionError("b must be between 1 and 200.");
  return run(async (tx) => {
    const ev = await getEvent(tx);
    if (beforeNight(ev.status)) throw new ActionError("Custom races open once Round 1 is published.", 409);
    // One-off racers join the list for the odds and results, but not this year's draw.
    const added = new Map<string, string>();
    for (const [i, r] of (input.newRacers ?? []).entries()) {
      const key = `new:${i}`;
      if (!input.racerIds.includes(key)) continue;
      const name = String(r.name ?? "").trim().slice(0, 40);
      if (!name) throw new ActionError("Enter a name for the new racer.");
      if (!isRating(r.oddsRating)) throw new ActionError(`An odds rating goes from 0 to ${MAX_KART_IQ}.`);
      if (await tx.racerListEntry.findFirst({ where: { name: { equals: name, mode: "insensitive" } } }))
        throw new ActionError(`${name} is on the racer list already. Pick them from the list, or use a fuller name.`, 409);
      const e = await tx.racerListEntry.create({ data: { name, oddsRating: r.oddsRating } });
      await timeline(tx, "add_racer", actor.id, null, { name });
      added.set(key, e.id);
    }
    const ids = input.racerIds.map((id) => added.get(id) ?? id);
    if ((await tx.racerListEntry.count({ where: { id: { in: ids } } })) !== ids.length)
      throw new ActionError("Every racer must be on the racer list.");
    let weights = await ratingsFor(tx, ids);
    const ch = input.chances ?? [];
    if (ch.some((c) => c != null)) {
      if (ch.length !== ids.length || ch.some((c) => c == null || !(c > 0)))
        throw new ActionError("Give every racer a winning chance above 0%, or leave them all blank.");
      weights = ch as number[]; // Plackett-Luce: win chance is proportional to weight
    }
    const q = L.openingQ(weights, b);
    const waits = isWii(place) && underWay(await onWii(tx, place));
    const last = (await tx.heat.aggregate({ _max: { wiiOrder: true } }))._max.wiiOrder ?? 0;
    const heat = await tx.heat.create({
      data: {
        roundId: null,
        number: 0,
        label,
        noBets: !!input.noBets,
        racerIds: ids,
        b,
        q,
        openingQ: q,
        state: ev.status === "NIGHT_OVER" ? "LOCKED" : "OPEN",
        wiiSlot: "NONE",
        wiiOrder: waits ? last + 1 : await frontOfQueue(tx),
        forWii: waits ? place : null,
      },
    });
    await timeline(tx, "custom_race", actor.id, heat.id, { label, noBets: !!input.noBets });
    if (isWii(place) && !waits) await placeOnWii(tx, heat.id, place);
    await fillWiis(tx);
    return { ...heat, waits };
  });
}

/** A custom race that isn't happening: every bet is refunded in full and it comes off its Wii. */
export async function callOffRace(actor: User, heatId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const heat = await tx.heat.findFirst({ where: { ...CUSTOM_RACE, id: heatId } });
    if (!heat) throw new ActionError("Only custom races can be called off.", 409);
    if (heat.state === "APPROVED") throw new ActionError("That race is finished. Edit its result instead.", 409);
    const refunded = await refundRaces(tx, [heat], actor.id);
    await tx.result.deleteMany({ where: { heatId } });
    await tx.heat.update({ where: { id: heatId }, data: { state: "DRAFT", wiiSlot: "NONE", forWii: null, lockedById: null, lockedAt: null } });
    await timeline(tx, "call_off", actor.id, null, { label: savedName(heat.label), refunded, heatIds: [heatId] });
    await fillWiis(tx);
    return { refunded };
  });
}

// ---------- betting ----------

/** Tidy a bet's message: single spaces, null when there's nothing in it. */
export function cleanMessage(raw: unknown): string | null {
  const t = typeof raw === "string" ? raw.trim().replace(/\s+/g, " ") : "";
  if (t.length > MESSAGE_MAX) throw new ActionError(`Keep the message under ${MESSAGE_MAX} characters.`);
  return t || null;
}

export async function placeBet(
  actor: User,
  input: { heatId: string; racerId: string; line: BetLine; stake: number | "ALL_IN"; seenPayoutCents?: number; message?: string | null },
) {
  const message = cleanMessage(input.message);
  return run(async (tx) => {
    const ev = await getEvent(tx);
    const user = await fresh(tx, actor.id);
    requireApproved(user);
    if (ev.status === "NIGHT_OVER") throw new ActionError("Betting is over for the night.");
    const heat = await tx.heat.findUnique({ where: { id: input.heatId } });
    if (!heat) throw new ActionError("Heat not found", 404);
    if (!canRace(ev.status, heat)) throw new ActionError("Betting opens when the heats are drawn.");
    if (heat.state !== "OPEN") throw new ActionError("Betting is closed on this heat.", 409);
    if (heat.noBets) throw new ActionError("No betting on this race.");
    if (user.balanceCents <= 0) throw new ActionError("Your balance is €0.00 or less. Top up with an admin to keep betting.");
    const stakeCents = input.stake === "ALL_IN" ? user.balanceCents : input.stake;
    if (input.stake !== "ALL_IN" && !ev.stakeButtonsCents.includes(stakeCents)) throw new ActionError("Pick one of the stake buttons.");
    if (stakeCents > user.balanceCents) throw new ActionError("Not enough balance for that stake.");
    const r = heat.racerIds.indexOf(input.racerId);
    if (r < 0) throw new ActionError("That racer isn't in this heat.");
    if (!L.openLines(heat.racerIds.length, heat.through).includes(input.line))
      throw new ActionError(heat.through === 1 ? "Only the winner goes through, so it's Win or Eliminated." : "With 2 racers both go through, so only Win bets are open.");
    const mine = user.racerListEntryId;
    if (mine && heat.racerIds.includes(mine)) {
      if (input.racerId !== mine || input.line === "ELIMINATED")
        throw new ActionError(`You're racing in this one: you can only back yourself ${byPlace((await loadRaceNamer(tx))(heat)) ? "for 1st or 1st/2nd" : `to Win${heat.through === 1 ? "" : " or Progress"}`}.`);
    }
    const idx = L.bundle(heat.racerIds.length, r, input.line, heat.through);
    const qt = L.quote(heat.q, heat.b, idx, stakeCents, ev.feeBps);
    if (input.seenPayoutCents != null && qt.payoutCents < input.seenPayoutCents * 0.95) {
      throw new ActionError("Odds moved", 409, { priceMoved: true, payoutCents: qt.payoutCents, stakeCents });
    }
    const bet = await tx.bet.create({
      data: {
        userId: user.id,
        heatId: heat.id,
        racerId: input.racerId,
        line: input.line,
        outcomeIdx: idx,
        stakeCents,
        // Nothing is taken up front: the fee on winnings is already off quotedPayoutCents.
        feeCents: 0,
        netCents: stakeCents,
        shares: qt.shares,
        quotedPayoutCents: qt.payoutCents,
        message,
      },
    });
    await tx.heat.update({ where: { id: heat.id }, data: { q: L.applyShares(heat.q, idx, qt.shares) } });
    await post(tx, [{ userId: user.id, type: "BET_STAKE", amountCents: -stakeCents, betId: bet.id, heatId: heat.id }]);
    const racer = await tx.racerListEntry.findUnique({ where: { id: input.racerId } });
    await timeline(tx, "bet", user.id, heat.id, {
      betId: bet.id,
      user: user.displayName,
      racer: racer && racerLabel(racer),
      line: input.line,
      stakeCents,
      payoutCents: qt.payoutCents,
      odds: L.stakeOdds(qt.grossCents, stakeCents),
    });
    return bet;
  });
}

/** Refund the stake (and the fee, on bets from before 26/12 that paid one up front); take the bet's shares back out of the market. */
async function refundBet(tx: Tx, betId: string, actorId: string, status: "VOIDED" | "REFUNDED") {
  const bet = await tx.bet.findUnique({ where: { id: betId } });
  if (!bet) throw new ActionError("Bet not found", 404);
  if (bet.status !== "OPEN") throw new ActionError("Only open (unsettled) bets can be voided or refunded.");
  await tx.bet.update({ where: { id: betId }, data: { status, settledAt: new Date() } });
  const heat = await tx.heat.findUnique({ where: { id: bet.heatId } });
  if (heat) {
    const q = heat.q.slice();
    bet.outcomeIdx.forEach((k) => (q[k] -= bet.shares));
    await tx.heat.update({ where: { id: heat.id }, data: { q } });
  }
  await post(tx, [
    { userId: bet.userId, type: "REFUND_STAKE", amountCents: bet.netCents, betId, heatId: bet.heatId, actorId },
    { userId: bet.userId, type: "REFUND_FEE", amountCents: bet.feeCents, betId, heatId: bet.heatId, actorId },
    { userId: null, type: "REFUND_FEE", amountCents: -bet.feeCents, betId, heatId: bet.heatId, actorId },
  ]);
}

export async function voidBet(actor: User, betId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const bet = await tx.bet.findUnique({ where: { id: betId } });
    await refundBet(tx, betId, actor.id, "VOIDED");
    await timeline(tx, "void_bet", actor.id, bet?.heatId ?? null, { betId });
  });
}

export async function refundAllOpen(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    const bets = await tx.bet.findMany({ where: { status: "OPEN" } });
    for (const b of bets) await refundBet(tx, b.id, actor.id, "REFUNDED");
    await timeline(tx, "refund_all", actor.id, null, { count: bets.length });
    return bets.length;
  });
}

// ---------- heat lifecycle ----------

export async function lockHeat(actor: User, heatId: string) {
  return run(async (tx) => {
    requireApproved(await fresh(tx, actor.id));
    const race = await tx.heat.findUnique({ where: { id: heatId }, select: { suddenDeath: true } });
    if (race && !canRace((await getEvent(tx)).status, race)) throw new ActionError("Races start when the heats are drawn.");
    const res = await tx.heat.updateMany({
      where: { id: heatId, state: "OPEN" },
      data: { state: "LOCKED", lockedById: actor.id, lockedAt: new Date() },
    });
    if (res.count !== 1) throw new ActionError("This heat isn't open.", 409);
    await timeline(tx, "lock", actor.id, heatId, { by: actor.displayName });
  });
}

export async function freezeAll(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    const res = await tx.heat.updateMany({
      where: { state: "OPEN" },
      data: { state: "LOCKED", lockedById: actor.id, lockedAt: new Date() },
    });
    await timeline(tx, "freeze_all", actor.id, null, { count: res.count });
    return res.count;
  });
}

export async function unlockHeat(actor: User, heatId: string) {
  requireMarshal(actor);
  return run(async (tx) => {
    const ev = await getEvent(tx);
    if (ev.status === "NIGHT_OVER") throw new ActionError("The night is over.");
    const res = await tx.heat.updateMany({
      where: { id: heatId, state: "LOCKED" },
      data: { state: "OPEN", lockedById: null, lockedAt: null },
    });
    if (res.count !== 1) throw new ActionError("This heat isn't locked.", 409);
    await timeline(tx, "unlock", actor.id, heatId, { by: actor.displayName });
  });
}

function validOrder(heat: Heat, order: string[]) {
  return (
    order.length === heat.racerIds.length &&
    new Set(order).size === order.length &&
    order.every((id) => heat.racerIds.includes(id))
  );
}

export async function submitResult(actor: User, heatId: string, order: string[]) {
  return run(async (tx) => {
    requireApproved(await fresh(tx, actor.id));
    const heat = await tx.heat.findUnique({ where: { id: heatId } });
    if (!heat) throw new ActionError("Heat not found", 404);
    if (!canRace((await getEvent(tx)).status, heat)) throw new ActionError("Races start when the heats are drawn.");
    if (heat.state !== "LOCKED" && heat.state !== "TENTATIVE")
      throw new ActionError("Lock the heat before submitting a result.", 409);
    if (!validOrder(heat, order)) throw new ActionError("Tap every racer once, 1st to last.");
    // An undone result is superseded but still counts towards the version.
    const prev = await tx.result.findFirst({ where: { heatId }, orderBy: { version: "desc" } });
    if (prev && !prev.superseded) await tx.result.update({ where: { id: prev.id }, data: { superseded: true } });
    await tx.result.create({
      data: { heatId, order, version: (prev?.version ?? 0) + 1, submittedById: actor.id },
    });
    await tx.heat.update({ where: { id: heatId }, data: { state: "TENTATIVE" } });
    await timeline(tx, "result_submitted", actor.id, heatId, { order, by: actor.displayName });
  });
}

export async function voteResult(actor: User, heatId: string, kind: "CONFIRM" | "CONTEST") {
  return run(async (tx) => {
    requireApproved(await fresh(tx, actor.id));
    const heat = await tx.heat.findUnique({ where: { id: heatId } });
    if (heat?.state !== "TENTATIVE") throw new ActionError("Nothing to confirm on this heat.");
    const res = await tx.result.findFirst({ where: { heatId, superseded: false }, orderBy: { version: "desc" } });
    if (!res) throw new ActionError("No result yet.");
    await tx.resultVote.upsert({
      where: { resultId_userId: { resultId: res.id, userId: actor.id } },
      update: { kind, at: new Date() },
      create: { resultId: res.id, userId: actor.id, kind },
    });
    await timeline(tx, kind === "CONFIRM" ? "confirm" : "contest", actor.id, heatId, { by: actor.displayName });
  });
}

async function settle(tx: Tx, heatId: string, order: string[], actorId: string) {
  const { through } = await tx.heat.findUniqueOrThrow({ where: { id: heatId }, select: { through: true } });
  const bets = await tx.bet.findMany({ where: { heatId, status: { in: ["OPEN", "WON", "LOST"] } } });
  let net = 0;
  let paid = 0;
  const now = new Date();
  for (const b of bets) {
    const won = lineWins(b.line, b.racerId, order, through);
    // The payout locked when the bet was placed, whichever fee applied then.
    const payout = won ? b.quotedPayoutCents : 0;
    net += b.netCents;
    paid += payout;
    await tx.bet.update({
      where: { id: b.id },
      data: { status: won ? "WON" : "LOST", payoutCents: payout, settledAt: now },
    });
    if (payout > 0) await post(tx, [{ userId: b.userId, type: "PAYOUT", amountCents: payout, betId: b.id, heatId, actorId }]);
  }
  // House result (can be negative) goes to the charity. The fee on winnings and rounding remainders land here too.
  await post(tx, [{ userId: null, type: "HOUSE_RESULT", amountCents: net - paid, heatId, actorId }]);
  return { net, paid, house: net - paid };
}

async function reverseSettlement(tx: Tx, heatId: string, actorId: string) {
  const bets = await tx.bet.findMany({ where: { heatId, status: { in: ["WON", "LOST"] } } });
  for (const b of bets) {
    if (b.payoutCents > 0)
      await post(tx, [
        { userId: b.userId, type: "RESETTLE_REVERSAL", amountCents: -b.payoutCents, betId: b.id, heatId, actorId },
      ]);
  }
  const charity = await tx.ledgerEntry.aggregate({
    _sum: { amountCents: true },
    where: { heatId, userId: null, type: { in: ["HOUSE_RESULT", "RESETTLE_REVERSAL"] } },
  });
  await post(tx, [
    { userId: null, type: "RESETTLE_REVERSAL", amountCents: -(charity._sum.amountCents ?? 0), heatId, actorId },
  ]);
}

export async function approveResult(actor: User, heatId: string) {
  requireMarshal(actor);
  return run(async (tx) => {
    const heat = await tx.heat.findUnique({ where: { id: heatId } });
    if (heat?.state !== "TENTATIVE") throw new ActionError("No tentative result to approve.", 409);
    const res = await tx.result.findFirst({ where: { heatId, superseded: false }, orderBy: { version: "desc" } });
    if (!res) throw new ActionError("No result yet.");
    await tx.result.update({ where: { id: res.id }, data: { approvedById: actor.id, approvedAt: new Date() } });
    const s = await settle(tx, heatId, res.order, actor.id);
    await tx.heat.update({
      where: { id: heatId },
      data: { state: "APPROVED" }, // stays on its Wii until someone taps Done
    });
    await timeline(tx, "result_approved", actor.id, heatId, { order: res.order, ...s, by: actor.displayName });
    return s;
  });
}

async function nextRoundPublished(tx: Tx, heatId: string) {
  const heat = await tx.heat.findUnique({ where: { id: heatId }, include: { round: true } });
  if (!heat) return true;
  if (!heat.round) return false; // custom race: never frozen
  const next = await tx.round.findFirst({ where: { number: heat.round.number + 1, status: "PUBLISHED" } });
  return !!next;
}

/** Admin edits an approved result: reverse and re-settle (spec 5, 9.4, 9.5). */
export async function editApprovedResult(actor: User, heatId: string, order: string[]) {
  requireAdmin(actor);
  return run(async (tx) => {
    const heat = await tx.heat.findUnique({ where: { id: heatId } });
    if (heat?.state !== "APPROVED") throw new ActionError("Only approved results can be edited here.");
    if (await nextRoundPublished(tx, heatId))
      throw new ActionError("The next round is published, so this result is frozen.");
    if (!validOrder(heat, order)) throw new ActionError("Tap every racer once, 1st to last.");
    const prev = await tx.result.findFirst({ where: { heatId, superseded: false }, orderBy: { version: "desc" } });
    if (prev) await tx.result.update({ where: { id: prev.id }, data: { superseded: true } });
    await tx.result.create({
      data: {
        heatId,
        order,
        version: (prev?.version ?? 0) + 1,
        submittedById: actor.id,
        approvedById: actor.id,
        approvedAt: new Date(),
      },
    });
    await reverseSettlement(tx, heatId, actor.id);
    const s = await settle(tx, heatId, order, actor.id);
    // A next-round draft built from the old result is now stale.
    const round = await tx.heat.findUnique({ where: { id: heatId }, include: { round: true } });
    if (round?.round) await tx.round.deleteMany({ where: { number: round.round.number + 1, status: "DRAFT" } });
    // Already on the record: a correction goes there too.
    const saved = await recordTournament(tx, true);
    if (!("problem" in saved) && (await tx.pastTournament.count({ where: { year: saved.year } }))) await recordTournament(tx);
    await timeline(tx, "result_edited", actor.id, heatId, { order, ...s, by: actor.displayName });
    return s;
  });
}

/**
 * A result went in for a race that hasn't finished (or started). The race goes back to racing with
 * betting locked and its bets still on; "Unlock betting" then reopens them. A marshal can undo a
 * result nobody has approved, as no money has moved. Undoing an approved one takes the payouts back,
 * so it's admin only. `approved` is what they saw, so a stale screen can't reverse a payout.
 */
export async function undoResult(actor: User, heatId: string, approved: boolean) {
  requireMarshal(actor);
  if (approved) requireAdmin(actor);
  return run(async (tx) => {
    if ((await getEvent(tx)).status === "NIGHT_OVER") throw new ActionError("The night is over.");
    const heat = await tx.heat.findUnique({ where: { id: heatId }, include: { round: true } });
    if (heat?.state !== "TENTATIVE" && heat?.state !== "APPROVED") throw new ActionError("There's no result to undo.", 409);
    if ((heat.state === "APPROVED") !== approved) throw new ActionError("That result has just changed. Check it and try again.", 409);
    let back: { wiiSlot?: "NONE"; wiiOrder?: number } = {};
    if (approved) {
      if (await nextRoundPublished(tx, heatId)) throw new ActionError("The next round is published, so this result is frozen.");
      await reverseSettlement(tx, heatId, actor.id);
      await tx.bet.updateMany({ where: { heatId, status: { in: ["WON", "LOST"] } }, data: { status: "OPEN", payoutCents: 0, settledAt: null } });
      // A next-round draft built from this result is now stale.
      if (heat.round) await tx.round.deleteMany({ where: { number: heat.round.number + 1, status: "DRAFT" } });
      // Already cleared off its Wii: it's next up again.
      if (!isWii(heat.wiiSlot)) back = { wiiSlot: "NONE", wiiOrder: await frontOfQueue(tx) };
    }
    await tx.result.updateMany({ where: { heatId, superseded: false }, data: { superseded: true } });
    await tx.heat.update({ where: { id: heatId }, data: { state: "LOCKED", ...back } });
    await timeline(tx, "result_undone", actor.id, heatId, { approved, by: actor.displayName });
  });
}

// ---------- phases ----------

/**
 * Pre-event -> time trials. Publishing Round 1 opens the heats (publishRound), and cancelling it
 * goes back to time trials (cancelRound), so this is the only phase an admin starts by hand.
 */
export async function startNight(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    const { status } = await getEvent(tx);
    // Round 1 can be out already if it was published before publishing also opened the heats.
    const round1Out = (await tx.round.count({ where: { number: 1, status: "PUBLISHED" } })) > 0;
    if (!beforeNight(status) || (status === "SETUP" && !round1Out)) throw new ActionError("The night has already started.", 409);
    await tx.event.update({ where: { id: "default" }, data: { status: round1Out ? "LIVE" : "SETUP" } });
    await timeline(tx, "night_started", actor.id, null, {});
  });
}

/** Undo a start by mistake. Times already logged are kept. */
export async function backToPreEvent(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    if ((await getEvent(tx)).status !== "SETUP") throw new ActionError("The phase has already changed.", 409);
    await tx.event.update({ where: { id: "default" }, data: { status: "PRE_EVENT" } });
    await timeline(tx, "back_to_pre_event", actor.id, null, {});
  });
}

// ---------- night over ----------

export async function nightOver(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    await tx.heat.updateMany({
      where: { state: "OPEN" },
      data: { state: "LOCKED", lockedById: actor.id, lockedAt: new Date() },
    });
    await tx.event.update({ where: { id: "default" }, data: { status: "NIGHT_OVER" } });
    await timeline(tx, "night_over", actor.id, null, {});
  });
}

/**
 * Race season <-> post-season. Only a switch: every race, bet and balance stays exactly as it is, and going back to
 * race season puts the app back where it was.
 */
export async function setMode(actor: User, mode: unknown) {
  requireAdmin(actor);
  if (mode !== "RACE_SEASON" && mode !== "POST_SEASON") throw new ActionError("Pick race season or post-season.");
  return run(async (tx) => {
    const ev = await getEvent(tx);
    if (ev.mode === mode) return;
    if (mode === "POST_SEASON") {
      if (ev.testFrom) throw new ActionError("End the test run first.", 409);
      if (ev.status !== "NIGHT_OVER") throw new ActionError("End the night first.", 409);
      if (await tx.bet.count({ where: { status: "OPEN" } })) throw new ActionError("Some bets are still open. Settle or refund them first.", 409);
    }
    await tx.event.update({ where: { id: "default" }, data: { mode } });
    await timeline(tx, "mode", actor.id, null, { mode });
  });
}

/** What an admin has to type before a reset goes through. */
export const RESET_WORD = "RESET";

/**
 * Wipe the night and go back to pre-event: every bet, race, result, top-up,
 * payout and ledger entry goes, so all balances and the charity total are €0.
 * Everyone approved goes back to the sign-up queue, admins included. Admins
 * keep their role, which is what opens the admin panel, so they can approve
 * people again. Accounts, photos, roles, racers, and settings stay;
 * bet messages go with their bets, and comments on the night go too.
 */
export async function resetNight(actor: User, confirm: string) {
  requireAdmin(actor);
  if (confirm.trim().toUpperCase() !== RESET_WORD) throw new ActionError(`Type ${RESET_WORD} to confirm.`);
  return run(async (tx) => {
    // A finished tournament is part of the record. Until it can be archived, nothing may wipe it.
    const ev = await getEvent(tx);
    if (ev.status === "NIGHT_OVER" && !ev.testFrom) throw new ActionError("This tournament is finished and on the record, so it can't be reset.", 409);
    await tx.bet.deleteMany();
    await tx.heat.deleteMany(); // results and votes go with their heat
    await tx.round.deleteMany();
    await tx.topUpRequest.deleteMany();
    await tx.cashOut.deleteMany();
    await tx.comment.deleteMany();
    await tx.ledgerEntry.deleteMany();
    await tx.timelineEvent.deleteMany();
    await tx.timeTrial.deleteMany();
    await undoTrialOdds(tx);
    await tx.timeCorrection.deleteMany();
    // A racer's link becomes their claim again, so approving them offers the same racer.
    await tx.$executeRaw`
      UPDATE "User"
      SET "status" = 'PENDING', "approvedAt" = NULL,
          "claimedRacerId" = COALESCE("racerListEntryId", "claimedRacerId"), "racerListEntryId" = NULL
      WHERE "status" = 'APPROVED'`;
    await tx.user.updateMany({ data: { balanceCents: 0 } });
    await tx.racerListEntry.updateMany({ where: { drawOverride: false }, data: { drawOverride: null } });
    await tx.racerListEntry.updateMany({ data: { pretend: false } });
    await tx.event.update({ where: { id: "default" }, data: { status: "PRE_EVENT", testFrom: null } });
    await timeline(tx, "night_reset", actor.id, null, {});
  });
}

// ---------- test runs ----------

/** History that's about people and their money. It's real even in a test run, so it stays. */
const REAL_HISTORY = [
  "signup", "approve_signup", "reject_signup", "undo_reject", "match_racer", "set_racer", "set_role", "topup", "adjustment",
  "add_racer", "set_kart_iq", "set_odds_rating", "settings", "past_results",
];
/** Ledger entries that can only come from betting or cashing out. */
const TEST_MONEY: LedgerType[] = [
  "BET_STAKE", "BET_FEE", "PAYOUT", "REFUND_STAKE", "REFUND_FEE", "RESETTLE_REVERSAL", "HOUSE_RESULT", "DONATION", "PAID_OUT",
];

/**
 * Fill the draw to `racers` with past racers who haven't signed up, as if they had,
 * each with a made-up time. Real racers in the draw count first. Nothing may have
 * been timed, raced or bet on yet, so everything endTest clears came from the test.
 */
export async function startTest(actor: User, racers: number) {
  requireAdmin(actor);
  return run(async (tx) => {
    const ev = await getEvent(tx);
    if (ev.testFrom) throw new ActionError("A test run is already on. End it first.", 409);
    if (!beforeNight(ev.status)) throw new ActionError("The night has started, so it's too late for a test run.", 409);
    const [races, bets, times, cashOuts, comments] = await Promise.all([
      tx.heat.count({ where: LIVE_HEAT }), tx.bet.count(), tx.timeTrial.count(), tx.cashOut.count(), tx.comment.count(),
    ]);
    const real = [races && "races", bets && "bets", times && "time trial times", cashOuts && "cash-outs", comments && "comments"].filter(Boolean);
    if (real.length) throw new ActionError(`There are already ${real.join(" and ")}, and ending a test would delete them. Clear them first.`, 409);

    const list = await tx.racerListEntry.findMany({ include: DRAW_USER });
    const already = list.filter(inDraw).length;
    const spare = list.filter((r) => !inDraw(r) && !r.user && r.drawOverride === null);
    const max = already + spare.length;
    if (!Number.isInteger(racers) || racers < Math.max(2, already) || racers > max)
      throw new ActionError(`Pick a number from ${Math.max(2, already)} to ${max}. ${already} real ${already === 1 ? "racer is" : "racers are"} in the draw already.`);
    const picked = shuffle(spare).slice(0, racers - already).map((r) => r.id);
    await tx.racerListEntry.updateMany({ where: { id: { in: picked } }, data: { pretend: true } });
    await tx.timeTrial.createMany({
      data: picked.map((racerId) => ({ racerId, ms: 100_000 + Math.floor(Math.random() * 50_000), enteredById: actor.id })),
    });
    // Any draft was drawn from the old field.
    await tx.round.deleteMany({ where: { status: "DRAFT" } });
    await tx.event.update({ where: { id: "default" }, data: { testFrom: ev.status } });
    await timeline(tx, "test_started", actor.id, null, { racers, pretend: picked.length });
    return { pretend: picked.length, real: already };
  });
}

/** Back to how things were: only sign-ups, top-ups and other changes to people made during the test stay. */
export async function endTest(actor: User) {
  requireAdmin(actor);
  return run(async (tx) => {
    const { testFrom } = await getEvent(tx);
    if (!testFrom) throw new ActionError("There's no test run on.", 409);
    await tx.bet.deleteMany();
    await tx.heat.deleteMany();
    await tx.round.deleteMany();
    await tx.cashOut.deleteMany();
    await tx.comment.deleteMany();
    await tx.timeCorrection.deleteMany();
    await tx.timeTrial.deleteMany();
    await undoTrialOdds(tx);
    await tx.ledgerEntry.deleteMany({ where: { type: { in: TEST_MONEY } } });
    await tx.$executeRaw`
      UPDATE "User" u
      SET "balanceCents" = COALESCE((SELECT SUM(l."amountCents") FROM "LedgerEntry" l WHERE l."userId" = u."id"), 0)`;
    const started = await tx.timelineEvent.findFirst({ where: { type: "test_started" }, orderBy: { createdAt: "desc" } });
    if (started) await tx.timelineEvent.deleteMany({ where: { createdAt: { gte: started.createdAt }, type: { notIn: REAL_HISTORY } } });
    await tx.racerListEntry.updateMany({ data: { pretend: false } });
    await tx.event.update({ where: { id: "default" }, data: { status: testFrom, testFrom: null } });
    await timeline(tx, "test_ended", actor.id, null, {});
  });
}

/** "@name", "name" or a revolut.me link -> "@name". */
export function normaliseRevolut(raw: string) {
  const t = raw.trim().replace(/^https?:\/\/(www\.)?revolut\.me\//i, "").replace(/^@+/, "").replace(/\/+$/, "");
  if (!/^[A-Za-z0-9._-]{3,32}$/.test(t)) return null;
  return `@${t.toLowerCase()}`;
}

export async function cashOut(actor: User, donateCents: number, revolut?: string) {
  return run(async (tx) => {
    const ev = await getEvent(tx);
    if (ev.status !== "NIGHT_OVER") throw new ActionError("Cash out opens when the night is over.");
    const user = await fresh(tx, actor.id);
    if (await tx.cashOut.findUnique({ where: { userId: user.id } })) throw new ActionError("You've already cashed out.");
    if (user.balanceCents <= 0) throw new ActionError("Nothing to cash out.");
    const d = Math.max(0, Math.min(user.balanceCents, Math.floor(donateCents)));
    let handle = user.revolutHandle;
    if (d < user.balanceCents) {
      handle = normaliseRevolut(revolut ?? user.revolutHandle ?? "");
      if (!handle) throw new ActionError("Enter your Revolut handle (like @dylanw) so we can pay you.");
      await tx.user.update({ where: { id: user.id }, data: { revolutHandle: handle } });
    }
    await post(tx, [
      { userId: user.id, type: "DONATION", amountCents: -d, actorId: user.id },
      { userId: null, type: "DONATION", amountCents: d, actorId: user.id, note: `Donation from ${user.displayName}` },
    ]);
    await tx.cashOut.create({ data: { userId: user.id, donateCents: d, payoutCents: user.balanceCents - d } });
    await timeline(tx, "cash_out", user.id, null, { donateCents: d, user: user.displayName, revolut: handle });
  });
}

export async function markPaid(actor: User, cashOutId: string) {
  requireAdmin(actor);
  return run(async (tx) => {
    const co = await tx.cashOut.findUnique({ where: { id: cashOutId } });
    if (!co || co.paidAt) throw new ActionError("Already paid.", 409);
    const user = await fresh(tx, co.userId);
    await post(tx, [{ userId: user.id, type: "PAID_OUT", amountCents: -user.balanceCents, actorId: actor.id }]);
    await tx.cashOut.update({
      where: { id: co.id },
      data: { paidAt: new Date(), paidById: actor.id, payoutCents: user.balanceCents },
    });
    await timeline(tx, "paid", actor.id, null, { userId: user.id, amountCents: user.balanceCents });
  });
}

// ---------- messages ----------

/** Admin takes a bet's message down everywhere. The bet itself stands. */
export async function deleteMessage(actor: User, betId: string) {
  requireAdmin(actor);
  await prisma.bet.update({ where: { id: betId }, data: { messageDeletedAt: new Date() } });
}

// ---------- comments on the night ----------

/** Nothing about a private one goes in the history, which every admin can read. */
export async function addComment(actor: User, raw: string, isPrivate: boolean) {
  const text = raw.trim();
  if (!text) throw new ActionError("Write something first.");
  if (text.length > COMMENT_MAX) throw new ActionError(`Keep it to ${COMMENT_MAX} characters.`);
  return run(async (tx) => {
    if ((await getEvent(tx)).status !== "NIGHT_OVER") throw new ActionError("Comments open when the night is over.");
    if ((await fresh(tx, actor.id)).status !== "APPROVED") throw new ActionError("Only people who've been approved can comment.", 403);
    await tx.comment.create({ data: { userId: actor.id, text, private: isPrivate } });
  });
}

/** Your own, or any public one if you're an admin. Someone else's private one is Dylan's alone, so to other admins it doesn't exist. */
export async function deleteComment(actor: User, id: string, isDylan: boolean) {
  const c = await prisma.comment.findUnique({ where: { id } });
  const mine = c?.userId === actor.id;
  if (!c || (c.private && !mine && !isDylan)) throw new ActionError("That comment is gone.", 404);
  if (!mine && !isDylan) requireAdmin(actor);
  await prisma.comment.deleteMany({ where: { id } });
}

// ---------- invariants (spec 12) ----------

export async function checkInvariants() {
  const sum = async (where: Prisma.LedgerEntryWhereInput) =>
    (await prisma.ledgerEntry.aggregate({ _sum: { amountCents: true }, where }))._sum.amountCents ?? 0;
  const moneyIn = await sum({ type: { in: ["SIGNUP_BALANCE", "SIGNUP_CHARITY", "TOPUP", "ADJUSTMENT"] } });
  const balances = (await prisma.user.aggregate({ _sum: { balanceCents: true } }))._sum.balanceCents ?? 0;
  const charity = await sum({ userId: null });
  const paidOut = -(await sum({ type: "PAID_OUT" }));
  const held = (await prisma.bet.aggregate({ _sum: { netCents: true }, where: { status: "OPEN" } }))._sum.netCents ?? 0;
  const users = await prisma.user.findMany({ select: { id: true, balanceCents: true } });
  const ledgerByUser = await prisma.ledgerEntry.groupBy({
    by: ["userId"],
    _sum: { amountCents: true },
    where: { userId: { not: null } },
  });
  const mismatched = users.filter(
    (u) => (ledgerByUser.find((l) => l.userId === u.id)?._sum.amountCents ?? 0) !== u.balanceCents,
  );
  const bets = await prisma.bet.findMany({ where: { status: { notIn: ["VOIDED", "REFUNDED"] } } });
  const ev = await getEvent();
  // Fees are on winnings, except bets from before 26/12, which paid theirs up front out of the stake.
  const feeDrift = bets.reduce((s, b) => {
    if (b.feeCents > 0) return s + b.feeCents - (b.stakeCents * ev.feeBps) / 10000;
    const gross = L.grossCents(b.shares);
    return s + gross - b.quotedPayoutCents - ((gross - b.stakeCents) * ev.feeBps) / 10000;
  }, 0);
  return {
    moneyIn,
    balances,
    charity,
    paidOut,
    held,
    balanced: moneyIn === balances + charity + paidOut + held,
    ledgerMatchesBalances: mismatched.length === 0,
    feeRoundingDriftCents: Math.round(feeDrift * 100) / 100,
  };
}
