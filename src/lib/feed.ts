// The Feed: every bet, with its message if it has one, newest first. One heat's
// share of it is that heat's thread. Old standalone shout-outs show here too.
import { prisma } from "./db";
import { photoUrl } from "./state";

export type Feed = Awaited<ReturnType<typeof getFeed>>;

const FEED_MAX = 2000;
const userSelect = { id: true, displayName: true, photoVersion: true } as const;

export async function getFeed({ heatId, limit = FEED_MAX }: { heatId?: string; limit?: number }) {
  const take = Math.min(FEED_MAX, Math.max(1, Math.floor(limit) || 50));
  const [bets, shouts, racers] = await Promise.all([
    prisma.bet.findMany({
      where: heatId ? { heatId } : {},
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: take + 1,
      include: { user: { select: userSelect }, heat: { select: { number: true, label: true, roundId: true } } },
    }),
    heatId
      ? []
      : prisma.shout.findMany({
          where: { deletedAt: null },
          orderBy: [{ createdAt: "desc" }, { id: "desc" }],
          take: take + 1,
          include: { user: { select: userSelect } },
        }),
    prisma.racerListEntry.findMany({ select: { id: true, name: true } }),
  ]);
  const person = (u: { id: string; displayName: string; photoVersion: number }) => ({ id: u.id, name: u.displayName, photo: photoUrl(u) });
  const all = [
    ...bets.map((b) => ({
      id: b.id,
      user: person(b.user),
      text: b.messageDeletedAt ? null : b.message,
      at: b.createdAt,
      bet: {
        heatLabel: b.heat.roundId ? `Heat ${b.heat.number}` : b.heat.label ?? "Custom race",
        racerName: racers.find((r) => r.id === b.racerId)?.name ?? "?",
        line: b.line,
        stakeCents: b.stakeCents,
        payoutCents: b.status === "WON" ? b.payoutCents : b.quotedPayoutCents,
        status: b.status,
      },
    })),
    ...shouts.map((s) => ({ id: s.id, user: person(s.user), text: s.text as string | null, at: s.createdAt, bet: null })),
  ].sort((a, b) => +b.at - +a.at);
  return { items: all.slice(0, take), more: all.length > take };
}
