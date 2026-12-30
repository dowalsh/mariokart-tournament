// Read side: builds the JSON that phones, the TV and the admin panel poll.
import { openPastContests } from "./past";
import { shownNames } from "./shownName";
import { loadShownNames } from "./shownNameDb";
import { trialView } from "./timeTrial";
import { finishing } from "./finishing";
import { NEW_KART_IQ, ratingFromKartIq, thisYearsImproved } from "./kartIq";
import { loadKartIqs } from "./kartIqDb";
import { suggestOdds, trialPoints } from "./oddsReview";
import { DRAW_USER, inDraw, racerLabel, racingCheck } from "./racing";
import type { BetLine } from "@/generated/prisma/client";
import { prisma } from "./db";
import { isStale, isWii, wiiNames, type Wii } from "./wii";
import { betProfitCents } from "./leaderboard";
import * as L from "./lmsr";
import { lineLabel } from "./format";
import { raceNames, savedName } from "./raceName";
import { loadRaceNamer } from "./raceNameDb";
import { DEFAULT_RATING, defaultB, getEvent, heatSizes, lineWins, roundLabel, checkInvariants, clearStaleWiis, CUSTOM_RACE, SD_ROUND, wiisFor } from "./engine";
import type { Heat as HeatRow, Bet, Result, ResultVote } from "@/generated/prisma/client";

const LINES: BetLine[] = ["WIN", "PROGRESS", "ELIMINATED"];
const DISPLAY_STAKE = 500; // the board shows what €5 pays (spec 4.3)

export function photoUrl(u: { id: string; photoVersion: number }) {
  return u.photoVersion > 0 ? `/api/photo/${u.id}?v=${u.photoVersion}` : null;
}

/** The link in Admin > Night > Settings wins; until one is saved there, REV_LINK is used. */
export function revolutLink(saved: string, env = process.env.REV_LINK): string {
  const isPlaceholder = !saved.trim() || saved.includes("your-handle");
  return isPlaceholder && env?.trim() ? env.trim() : saved;
}

async function charityCents() {
  const s = await prisma.ledgerEntry.aggregate({ _sum: { amountCents: true }, where: { userId: null } });
  return s._sum.amountCents ?? 0;
}

const userSelect = {
  id: true,
  displayName: true,
  chosenName: true,
  isRacer: true,
  photoVersion: true,
  balanceCents: true,
  role: true,
  status: true,
} as const;

export type PublicState = Awaited<ReturnType<typeof buildPublicState>>;

let cache: { at: number; data: PublicState } | null = null;

export async function getPublicState(): Promise<PublicState> {
  if (cache && Date.now() - cache.at < 700) return cache.data;
  let data = await buildPublicState();
  if (data.heats.some((h) => isStale({ ...h, approvedAt: h.result?.approvedAt ?? null }, data.event.wiis))) {
    // The board matters more than tidying it, so a failure here waits for the next read.
    const cleared = await clearStaleWiis().then(() => true, (e) => (console.error("Clearing finished races", e), false));
    if (cleared) data = await buildPublicState();
  }
  cache = { at: Date.now(), data };
  return data;
}

export function invalidatePublicState() {
  cache = null;
}

async function buildPublicState() {
  const heatInclude = {
    bets: { where: { status: { in: ["OPEN" as const, "WON" as const, "LOST" as const] } } },
    results: { where: { superseded: false }, include: { votes: true } },
  };
  const [ev, charity, users, racerRows, rounds, customHeats, corrections, events] = await Promise.all([
    getEvent(),
    charityCents(),
    prisma.user.findMany({ where: { status: { not: "REJECTED" } }, select: { ...userSelect, racerListEntryId: true } }),
    prisma.racerListEntry.findMany({ orderBy: { name: "asc" }, include: { timeTrial: true, ...DRAW_USER } }),
    prisma.round.findMany({
      where: { status: "PUBLISHED", number: { gt: SD_ROUND } },
      orderBy: { number: "asc" },
      include: {
        heats: { orderBy: { number: "asc" }, include: heatInclude },
      },
    }),
    // Everything outside the bracket: custom races, and sudden death once it's published.
    prisma.heat.findMany({
      where: { OR: [CUSTOM_RACE, { round: { number: SD_ROUND, status: "PUBLISHED" } }] },
      include: { ...heatInclude, round: { select: { wiis: true } } }, orderBy: [{ createdAt: "asc" }, { number: "asc" }],
    }),
    prisma.timeCorrection.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    prisma.timelineEvent.findMany({
      where: { type: { in: ["bet", "result_approved", "result_edited", "cancel_round", "call_off"] } },
      orderBy: { createdAt: "desc" },
      take: 30,
    }),
  ]);
  const shown = shownNames(users, racerRows);
  // `saved` is the name written down at the time, for someone who's no longer here.
  const name = (id: string | null | undefined, saved = "Someone") => {
    const u = users.find((x) => x.id === id);
    return u ? shown.person(u) : shown.short(saved);
  };
  // What the leaderboard ranks by. Profit needs every settled bet, so it's only worked out when chosen.
  const settled =
    ev.leaderboardBy === "PROFIT"
      ? await prisma.bet.findMany({
          where: { status: { in: ["WON", "LOST"] } },
          select: { userId: true, status: true, stakeCents: true, payoutCents: true },
        })
      : null;
  const scoreCents = (u: { id: string; balanceCents: number }) =>
    settled ? betProfitCents(settled.filter((b) => b.userId === u.id)) : u.balanceCents;
  // Racers come from the list; a linked (approved) account lends its photo.
  const racing = racingCheck(rounds.find((r) => r.number === 1)?.heats ?? null);
  const racers = racerRows.map((r) => {
    const u = users.find((x) => x.racerListEntryId === r.id && x.status === "APPROVED");
    return { id: r.id, name: shown.racer(r, u), photo: u ? photoUrl(u) : null, userId: u?.id ?? null, racing: racing({ id: r.id, inDraw: inDraw(r) }) };
  });
  const racerName = (id: string | null | undefined) => racers.find((r) => r.id === id)?.name ?? "?";

  type H = HeatRow & { bets: Bet[]; results: (Result & { votes: ResultVote[] })[] };
  const heatView = (h: H, round: { number: number; heats: { id: string; number: number }[] } | null) => {
      const n = h.racerIds.length;
      const racers = h.racerIds.map((rid, r) => {
        const plus = h.bets
          .filter((b) => b.racerId === rid && b.line !== "ELIMINATED")
          .reduce((s, b) => s + b.stakeCents, 0);
        const minus = h.bets
          .filter((b) => b.racerId === rid && b.line === "ELIMINATED")
          .reduce((s, b) => s + b.stakeCents, 0);
        const lines = Object.fromEntries(
          LINES.map((line) => {
            const idx = L.bundle(n, r, line, h.through);
            const p = h.q.length ? L.bundlePrice(h.q, h.b, idx) : 1 / n;
            // Odds are what a €5 bet actually gets (spec 4.5), before the fee on winnings. The payout is after it.
            const qt = h.q.length ? L.quote(h.q, h.b, idx, DISPLAY_STAKE, ev.feeBps) : null;
            const odds = qt ? L.stakeOdds(qt.grossCents, DISPLAY_STAKE) : L.fractionalOdds(p);
            return [line, { odds, pays5Cents: qt?.payoutCents ?? 0 }];
          }),
        ) as Record<BetLine, { odds: string; pays5Cents: number }>;
        return { id: rid, plusCents: plus, minusCents: minus, lines };
      });
      const res = h.results.sort((a, b) => b.version - a.version)[0];
      let result = null;
      if (res && (h.state === "TENTATIVE" || h.state === "APPROVED")) {
        const winners = h.bets
          .filter((b) => lineWins(b.line, b.racerId, res.order, h.through))
          .map((b) => ({
            betId: b.id,
            userId: b.userId,
            userName: name(b.userId),
            racerId: b.racerId,
            racerName: racerName(b.racerId),
            line: b.line,
            stakeCents: b.stakeCents,
            payoutCents: b.quotedPayoutCents,
          }))
          .sort((a, b) => b.payoutCents - a.payoutCents);
        const net = h.bets.reduce((s, b) => s + b.netCents, 0);
        const paid = winners.reduce((s, w) => s + w.payoutCents, 0);
        result = {
          id: res.id,
          order: res.order,
          version: res.version,
          submittedBy: name(res.submittedById),
          submittedAt: res.submittedAt,
          approved: !!res.approvedAt,
          approvedAt: res.approvedAt,
          approvedBy: res.approvedById ? name(res.approvedById) : null,
          confirms: res.votes.filter((v) => v.kind === "CONFIRM").map((v) => name(v.userId)),
          contests: res.votes.filter((v) => v.kind === "CONTEST").map((v) => name(v.userId)),
          payouts: winners,
          houseCents: net - paid,
        };
      }
      return {
        id: h.id,
        number: h.number,
        custom: !round,
        label: round ? raceNames(round).get(h.id)! : savedName(h.label),
        noBets: h.noBets,
        suddenDeath: h.suddenDeath,
        through: h.through,
        track: h.track,
        roundNumber: round?.number ?? 0,
        roundLabel: round ? roundLabel(round.heats.length, round.number) : h.suddenDeath ? "Time trial" : "Extra race",
        state: h.state,
        wiiSlot: h.wiiSlot,
        wiiOrder: h.wiiOrder,
        forWii: h.forWii as Wii | null, // a custom race waiting for this Wii
        b: h.b,
        q: h.q,
        lockedBy: h.lockedById ? name(h.lockedById) : null,
        lockedAt: h.lockedAt,
        racers,
        result,
        betCount: h.bets.length,
      };
  };
  const heats = [
    ...rounds.flatMap((round) => round.heats.map((h) => heatView(h, round))),
    ...customHeats.map((h) => heatView(h, null)),
  ];

  const bets = new Map([...rounds.flatMap((r) => r.heats), ...customHeats].flatMap((h) => h.bets).map((b) => [b.id, b]));
  // Once a round is cancelled (or a custom race called off), what happened on its heats before that is off the ticker.
  const cancels = events
    .filter((e) => e.type === "cancel_round" || e.type === "call_off")
    .map((e) => ({ at: +e.createdAt, heatIds: ((e.payload ?? {}) as { heatIds?: string[] }).heatIds ?? [] }));
  const current = events.filter((e) => !e.heatId || !cancels.some((c) => +e.createdAt <= c.at && c.heatIds.includes(e.heatId!)))
    // A result that was undone isn't news any more.
    .filter((e) => !e.type.startsWith("result_") || heats.find((h) => h.id === e.heatId)?.state === "APPROVED");
  const ticker = [
    ...current.map((e) => {
      const p = (e.payload ?? {}) as Record<string, unknown>;
      const heat = heats.find((h) => h.id === e.heatId);
      const hn = heat ? heat.label : "";
      let text = "";
      let message: string | null = null; // what the bettor wrote, shown in italics after the text
      if (e.type === "bet") {
        const racerId = bets.get(p.betId as string)?.racerId;
        text = `💶 ${name(e.actorId, String(p.user))} €${((p.stakeCents as number) / 100).toFixed(2).replace(/\.00$/, "")} ${lineLabel(p.line as BetLine, hn)} ${racerId ? racerName(racerId) : shown.short(String(p.racer))} @ ${p.odds}`;
        const bet = bets.get(p.betId as string);
        if (bet?.message && !bet.messageDeletedAt) message = bet.message;
      } else if (e.type === "cancel_round") text = `↩️ ${p.label} cancelled for a redraw. All bets refunded`;
      else if (e.type === "call_off") text = `↩️ ${p.label} called off. ${p.refunded ? "All bets refunded" : ""}`.trim();
      else if (e.type === "result_approved" || e.type === "result_edited") {
        const order = (p.order as string[]) ?? [];
        text = `🏁 ${hn}: ${order.map((id, i) => `${i + 1}. ${racerName(id)}`).join(", ")}`;
      }
      return { id: e.id, kind: e.type === "bet" ? "bet" : "result", text, message, at: e.createdAt };
    }),
  ]
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, 30);

  // The newest bets, for the speech bubbles on the TV. Voided and refunded ones aren't in `bets`.
  const latestBets = [...bets.values()]
    .sort((a, b) => +b.createdAt - +a.createdAt)
    .slice(0, 5)
    .map((b) => {
      const u = users.find((x) => x.id === b.userId);
      return {
        id: b.id,
        user: { id: b.userId, name: name(b.userId), photo: u ? photoUrl(u) : null },
        text: b.messageDeletedAt ? null : b.message,
        race: heats.find((h) => h.id === b.heatId)?.label,
        racerName: racerName(b.racerId),
        line: b.line,
        stakeCents: b.stakeCents,
        payoutCents: b.status === "WON" ? b.payoutCents : b.quotedPayoutCents,
        status: b.status,
      };
    });

  const lastRound = rounds[rounds.length - 1];
  let champion: string | null = null;
  if (lastRound && lastRound.heats.length === 1 && lastRound.heats[0].state === "APPROVED") {
    champion = heats.find((h) => h.id === lastRound.heats[0].id)?.result?.order[0] ?? null;
  }

  const roundViews = rounds.map((r) => ({
    id: r.id,
    number: r.number,
    label: roundLabel(r.heats.length, r.number),
    heatIds: r.heats.map((h) => h.id),
  }));
  const trial = trialView(
    racerRows.filter(inDraw).map((r) => ({
      id: r.id, name: racerLabel(r), ms: r.timeTrial?.ms ?? null, at: r.timeTrial?.createdAt ?? null, by: r.timeTrial ? name(r.timeTrial.enteredById) : null,
    })),
    customHeats.filter((h) => h.suddenDeath).map((h) => ({
      id: h.id, racerIds: h.racerIds, through: h.through, order: h.state === "APPROVED" ? h.results[0]?.order ?? null : null,
    })),
  );
  // For the champion screen, so only once there is one.
  const improved = champion
    ? thisYearsImproved(
        ...(await Promise.all([prisma.pastTournament.findMany(), prisma.pastResult.findMany()])),
        (lastRound.publishedAt ?? new Date()).getFullYear(),
        finishing({ rounds: roundViews, heats, timeTrial: trial }).ranking,
      )
    : null;

  // Shared Up next queue (same rule as engine.upNextQueue).
  const upNext = heats
    .filter((h) => (h.wiiSlot === "NONE" || h.wiiSlot === "UP_NEXT") && h.state !== "APPROVED" && !h.forWii)
    .sort((a, b) => a.wiiOrder - b.wiiOrder || a.number - b.number)
    .map((h) => h.id);

  return {
    upNext,
    event: {
      status: ev.status,
      mode: ev.mode,
      test: ev.testFrom !== null,
      trialTrack: ev.trialTrack,
      trialStaffMs: ev.trialStaffMs,
      tvSeconds: ev.tvSeconds,
      wiiNames: wiiNames(ev),
      // The Wiis this round's heats load onto. A custom race can be on another one too.
      wiis: wiisFor(rounds[rounds.length - 1] ?? customHeats.find((h) => h.round)?.round),
      leaderboardBy: ev.leaderboardBy,
      targetCents: ev.targetCents,
      charityCents: charity,
      revolutUrl: revolutLink(ev.revolutUrl),
      stakeButtonsCents: ev.stakeButtonsCents,
      feeBps: ev.feeBps,
      signupCents: ev.signupCents,
      signupBalanceCents: ev.signupBalanceCents,
    },
    racers,
    users: users.map((u) => ({
      id: u.id,
      name: shown.person(u),
      isRacer: u.isRacer,
      racerId: u.status === "APPROVED" ? u.racerListEntryId : null,
      photo: photoUrl(u),
      balanceCents: u.balanceCents,
      scoreCents: scoreCents(u),
      role: u.role,
      status: u.status,
    })),
    rounds: roundViews,
    heats,
    ticker,
    latestBets,
    timeTrial: {
      open: ev.status === "SETUP" && !rounds.some((r) => r.number === 1),
      ...trial,
      corrections: corrections.map((c) => ({ id: c.id, racerId: c.racerId, ms: c.ms, by: name(c.submittedById) })),
    },
    champion,
    improved,
    serverTime: new Date().toISOString(),
  };
}

// ---------- my data ----------

export async function getMe(userId: string) {
  const [user, bets, ledger, topUps, cashOut, ev, raceNameOf, shown] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId }, include: { racerListEntry: true } }),
    prisma.bet.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, include: { heat: true } }),
    prisma.ledgerEntry.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 200 }),
    prisma.topUpRequest.findMany({ where: { userId, status: "PENDING" } }),
    prisma.cashOut.findUnique({ where: { userId } }),
    getEvent(),
    loadRaceNamer(),
    loadShownNames(),
  ]);
  if (!user) return null;
  let canBet: { ok: boolean; reason?: string; /** Only an empty balance stops them. */ broke?: boolean } = { ok: true };
  if (user.status === "PENDING") canBet = { ok: false, reason: "Waiting for approval" };
  else if (user.status === "REJECTED") canBet = { ok: false, reason: "Not approved, talk to an admin" };
  else if (ev.status === "NIGHT_OVER") canBet = { ok: false, reason: "Betting is over" };
  else if (ev.status === "PRE_EVENT") canBet = { ok: false, reason: "Betting opens when the heats are drawn" };
  else if (user.balanceCents <= 0) canBet = { ok: false, broke: true, reason: "Top up to keep betting" };
  return {
    user: {
      id: user.id,
      name: user.chosenName ?? user.displayName,
      chosenName: user.chosenName,
      // What everyone sees if they don't choose one.
      usualName: user.racerListEntry && user.status === "APPROVED" ? shown.racer(user.racerListEntry) : shown.short(user.displayName),
      role: user.role,
      status: user.status,
      isRacer: user.isRacer,
      balanceCents: user.balanceCents,
      paymentRef: user.paymentRef,
      photo: photoUrl(user),
      listName: user.racerListEntry?.name ?? null,
      racerId: user.status === "APPROVED" ? user.racerListEntryId : null,
      revolutHandle: user.revolutHandle,
    },
    canBet,
    bets: bets.map((b) => betView(b, raceNameOf(b.heat))),
    ledger: ledger.map((l) => ({ id: l.id, type: l.type, amountCents: l.amountCents, note: l.note, at: l.createdAt, heatId: l.heatId })),
    pendingTopUps: topUps.map((t) => ({ id: t.id, amountCents: t.amountCents, at: t.createdAt })),
    cashOut: cashOut && { donateCents: cashOut.donateCents, payoutCents: cashOut.payoutCents, paidAt: cashOut.paidAt },
  };
}

function betView(b: {
  id: string;
  heatId: string;
  racerId: string;
  line: BetLine;
  stakeCents: number;
  feeCents: number;
  quotedPayoutCents: number;
  payoutCents: number;
  status: string;
  createdAt: Date;
  settledAt: Date | null;
}, heatLabel: string) {
  return {
    id: b.id,
    heatId: b.heatId,
    heatLabel,
    racerId: b.racerId,
    line: b.line,
    stakeCents: b.stakeCents,
    feeCents: b.feeCents,
    payoutIfWinCents: b.quotedPayoutCents,
    payoutCents: b.payoutCents,
    status: b.status,
    at: b.createdAt,
    settledAt: b.settledAt,
  };
}

// ---------- admin ----------

export async function getAdminState() {
  const [ev, users, list, topUps, rounds, cashOuts, events, openBets, messageBets, pastContests] = await Promise.all([
    getEvent(),
    prisma.user.findMany({ orderBy: { createdAt: "asc" }, include: { racerListEntry: true } }),
    prisma.racerListEntry.findMany({ orderBy: { name: "asc" }, include: DRAW_USER }),
    prisma.topUpRequest.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    prisma.round.findMany({ orderBy: { number: "asc" }, include: { heats: { orderBy: { number: "asc" } } } }),
    prisma.cashOut.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.timelineEvent.findMany({ orderBy: { createdAt: "desc" }, take: 400 }),
    prisma.bet.findMany({ where: { status: "OPEN" }, select: { id: true, heatId: true } }),
    prisma.bet.findMany({
      where: { message: { not: null }, messageDeletedAt: null },
      orderBy: { createdAt: "desc" },
      take: 100,
      select: { id: true, userId: true, message: true, createdAt: true },
    }),
    openPastContests(),
  ]);
  const name = (id: string | null | undefined) => users.find((u) => u.id === id)?.displayName ?? "—";
  const iqs = await loadKartIqs();
  const trials = await prisma.timeTrial.findMany({ select: { racerId: true, ms: true } });
  const times = trials.map((t) => t.ms);
  const trialMs = (id: string) => trials.find((t) => t.racerId === id)?.ms ?? null;
  const ratingOf = (id: string) => iqs.get(id)?.rating ?? DEFAULT_RATING;
  // New racers' odds with what their time trial suggests. Null for anyone who has raced before.
  const oddsOf = (e: (typeof list)[number]) => (iqs.get(e.id)?.worked != null ? null : { ...suggestOdds(e, trialPoints(trialMs(e.id), times)), ms: trialMs(e.id) });
  const ratingWhenPublished = (id: string) => {
    const e = list.find((x) => x.id === id);
    const odds = e && oddsOf(e);
    return odds ? ratingFromKartIq(odds.suggested) : ratingOf(id);
  };
  const customHeats = await prisma.heat.findMany({ where: CUSTOM_RACE, orderBy: { createdAt: "asc" } });
  const openBetIds = new Set(openBets.map((b) => b.id));

  const allRounds = rounds.map((r) => ({
    id: r.id,
    number: r.number,
    status: r.status,
    label: roundLabel(r.heats.length, r.number),
    wiis: wiisFor(r),
    heats: r.heats.map((h) => ({
      id: h.id,
      number: h.number,
      name: raceNames(r).get(h.id)!,
      state: h.state,
      wiiSlot: h.wiiSlot,
      b: h.b,
      through: h.through,
      track: h.track,
      racerIds: h.racerIds,
      worstCaseCents: h.racerIds.length >= 2 ? Math.round(L.worstCaseFromRatings(h.b, h.racerIds.map(r.status === "DRAFT" ? ratingWhenPublished : ratingOf)) * 100) : 0,
    })),
  }));

  const roundViews = allRounds.filter((r) => r.number > SD_ROUND);
  const suddenDeath = allRounds.find((r) => r.number === SD_ROUND) ?? null;

  // Risk meter (spec 4.4): this round, heats still running, and a projection of rounds to come.
  const unsettled = roundViews
    .filter((r) => r.status === "PUBLISHED")
    .flatMap((r) => r.heats)
    .filter((h) => h.state !== "APPROVED")
    .reduce((s, h) => s + h.worstCaseCents, 0);
  // Custom and sudden death races with betting that haven't been approved: worst case from their own opening odds.
  const customOpen = await prisma.heat.findMany({
    where: { OR: [CUSTOM_RACE, { round: { number: SD_ROUND, status: "PUBLISHED" } }], noBets: false, NOT: { state: "APPROVED" } },
    select: { b: true, openingQ: true, racerIds: true },
  });
  const customCents = customOpen
    .filter((h) => h.racerIds.length >= 2 && h.openingQ.length)
    .reduce((s, h) => s + Math.round(L.worstCase(h.b, h.openingQ) * 100), 0);
  const draft = roundViews.find((r) => r.status === "DRAFT");
  let projectedLater = 0;
  if (draft) {
    let n = draft.heats.length * 2;
    while (draft.heats.length > 1 && n >= 2) {
      const sizes = heatSizes(n);
      const b = defaultB(sizes.length);
      projectedLater += sizes.reduce((s, k) => s + Math.round(L.worstCaseFromRatings(b, Array(k).fill(1)) * 100), 0);
      if (sizes.length === 1) break;
      n = sizes.length * 2;
    }
  }
  const settledHouse = await prisma.ledgerEntry.aggregate({
    _sum: { amountCents: true },
    where: { userId: null, type: { in: ["HOUSE_RESULT", "RESETTLE_REVERSAL"] } },
  });

  const listName = (id: string | null) => (id ? list.find((r) => r.id === id)?.name ?? null : null);
  const linkedTo = (rid: string) => users.find((u) => u.racerListEntryId === rid);
  const pendingClaims = (rid: string) => users.filter((u) => u.status === "PENDING" && u.claimedRacerId === rid).length;

  return {
    event: ev,
    invariants: await checkInvariants(),
    queue: users
      .filter((u) => u.status === "PENDING")
      .map((u) => ({
        id: u.id,
        name: u.displayName,
        role: u.role,
        isRacer: u.isRacer,
        paymentRef: u.paymentRef,
        claimedRacerId: u.claimedRacerId,
        listName: listName(u.claimedRacerId),
        duplicateClaim:
          !!u.claimedRacerId && (!!linkedTo(u.claimedRacerId) || pendingClaims(u.claimedRacerId) > 1),
        createdAt: u.createdAt,
      })),
    topUps: topUps.map((t) => ({ id: t.id, userId: t.userId, name: name(t.userId), amountCents: t.amountCents, at: t.createdAt })),
    racerList: list.map((e) => ({
      id: e.id,
      name: racerLabel(e),
      realName: e.name,
      pretend: e.pretend,
      rating: ratingOf(e.id),
      // For a new racer (raced: false) this is their odds rating, which only admins see.
      kartIq: Math.round((iqs.get(e.id)?.kartIq ?? NEW_KART_IQ) * 10) / 10,
      kartIqSet: iqs.get(e.id)?.set ?? false, // by an admin, not from past results or the usual 40
      raced: iqs.get(e.id)?.worked != null,
      odds: oddsOf(e),
      racing: inDraw(e),
      linkedTo: linkedTo(e.id)?.displayName ?? null,
      linkedUserId: linkedTo(e.id)?.id ?? null,
      pendingClaims: pendingClaims(e.id),
    })),
    customRaces: customHeats.map((h) => ({
      id: h.id,
      label: savedName(h.label),
      state: h.state,
      wiiSlot: h.wiiSlot,
      noBets: h.noBets,
      racerIds: h.racerIds,
    })),
    users: users.map((u) => ({
      id: u.id,
      name: u.displayName,
      chosenName: u.chosenName,
      email: u.email,
      role: u.role,
      status: u.status,
      isRacer: u.isRacer,
      listId: u.racerListEntryId,
      listName: u.racerListEntry?.name ?? null,
      balanceCents: u.balanceCents,
      paymentRef: u.paymentRef,
      revolutHandle: u.revolutHandle,
    })),
    rounds: roundViews,
    suddenDeath,
    risk: {
      budgetCents: ev.riskBudgetCents,
      draftCents: [draft, suddenDeath?.status === "DRAFT" ? suddenDeath : null].reduce((sum, r) => sum + (r?.heats ?? []).reduce((s, h) => s + h.worstCaseCents, 0), 0),
      unsettledCents: unsettled,
      customCents,
      projectedLaterCents: projectedLater,
      houseSoFarCents: settledHouse._sum.amountCents ?? 0,
    },
    cashOuts: cashOuts.map((c) => ({
      ...c,
      name: name(c.userId),
      revolutHandle: users.find((u) => u.id === c.userId)?.revolutHandle ?? null,
    })),
    timeline: events.map((e) => ({
      id: e.id,
      heatId: e.heatId,
      type: e.type,
      actor: e.actorId ? name(e.actorId) : null,
      payload: e.payload,
      at: e.createdAt,
      betOpen: e.type === "bet" && openBetIds.has(((e.payload ?? {}) as { betId?: string }).betId ?? ""),
    })),
    messages: messageBets.map((b) => ({ id: b.id, name: name(b.userId), text: b.message!, at: b.createdAt })),
    pastContests,
    openBetCount: openBets.length,
  };
}
