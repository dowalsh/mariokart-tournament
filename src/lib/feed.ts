// The Feed: every bet, with its message if it has one, newest first. One heat's
// share of it is that heat's thread. One person's share is their "My bets".
import { prisma } from "./db";
import { loadRaceNamer } from "./raceNameDb";
import { racerLabel } from "./racing";
import { loadNameShortener } from "./shownNameDb";
import { photoUrl } from "./state";

export type Feed = Awaited<ReturnType<typeof getFeed>>;

const FEED_MAX = 2000;
const userSelect = { id: true, displayName: true, photoVersion: true } as const;

export async function getFeed({ heatId, userId, limit = FEED_MAX }: { heatId?: string; userId?: string; limit?: number }) {
  const take = Math.min(FEED_MAX, Math.max(1, Math.floor(limit) || 50));
  const [bets, racers, raceNameOf, short] = await Promise.all([
    prisma.bet.findMany({
      where: { heatId, userId },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      include: { user: { select: userSelect }, heat: { select: { id: true, label: true } } },
    }),
    prisma.racerListEntry.findMany({ select: { id: true, name: true, pretend: true } }),
    loadRaceNamer(),
    loadNameShortener(),
  ]);
  const person = (u: { id: string; displayName: string; photoVersion: number }) => ({ id: u.id, name: short(u.displayName), photo: photoUrl(u) });
  const all = bets.map((b) => ({
    id: b.id,
    user: person(b.user),
    text: b.messageDeletedAt ? null : b.message,
    at: b.createdAt,
    bet: {
      heatLabel: raceNameOf(b.heat),
      racerId: b.racerId,
      racerName: racers.filter((r) => r.id === b.racerId).map((r) => short(racerLabel(r)))[0] ?? "?",
      line: b.line,
      stakeCents: b.stakeCents,
      payoutCents: b.status === "WON" ? b.payoutCents : b.quotedPayoutCents,
      status: b.status,
    },
  }));
  return { items: all.slice(0, take), more: all.length > take };
}
