// The Feed: every bet, with its message if it has one, newest first. One heat's
// share of it is that heat's thread. One person's share is their "My bets".
import { prisma } from "./db";
import { loadRaceNamer } from "./raceNameDb";
import { loadShownNames } from "./shownNameDb";
import { photoUrl } from "./state";

export type Feed = Awaited<ReturnType<typeof getFeed>>;

const FEED_MAX = 2000;
const userSelect = { id: true, displayName: true, chosenName: true, photoVersion: true } as const;

export async function getFeed({ heatId, userId, limit = FEED_MAX }: { heatId?: string; userId?: string; limit?: number }) {
  const take = Math.min(FEED_MAX, Math.max(1, Math.floor(limit) || 50));
  const [bets, racers, raceNameOf, names] = await Promise.all([
    prisma.bet.findMany({
      where: { heatId, userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      include: { user: { select: userSelect }, heat: { select: { id: true, label: true } } },
    }),
    prisma.racerListEntry.findMany({ select: { id: true, name: true, pretend: true, user: { select: { status: true, chosenName: true } } } }),
    loadRaceNamer(),
    loadShownNames(),
  ]);
  const person = (u: { id: string; displayName: string; chosenName: string | null; photoVersion: number }) => ({ id: u.id, name: names.person(u), photo: photoUrl(u) });
  const all = bets.map((b) => ({
    id: b.id,
    user: person(b.user),
    text: b.messageDeletedAt ? null : b.message,
    at: b.createdAt,
    bet: {
      heatLabel: raceNameOf(b.heat),
      racerId: b.racerId,
      racerName: racers.filter((r) => r.id === b.racerId).map((r) => names.racer(r, r.user?.status === "APPROVED" ? r.user : null))[0] ?? "?",
      line: b.line,
      stakeCents: b.stakeCents,
      payoutCents: b.status === "WON" ? b.payoutCents : b.quotedPayoutCents,
      status: b.status,
    },
  }));
  return { items: all.slice(0, take), more: all.length > take };
}
