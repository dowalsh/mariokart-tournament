// One person's whole balance history, for admins. People see their own through getMe.
import { prisma } from "./db";
import { lineLabel } from "./format";
import { loadRaceNamer } from "./raceNameDb";
import { loadShownNames } from "./shownNameDb";

export type Ledger = Awaited<ReturnType<typeof getLedger>>;

/** Newest first, each with the balance it left. */
export async function getLedger(userId: string) {
  const [entries, bets, racers, staff, raceNameOf, names] = await Promise.all([
    prisma.ledgerEntry.findMany({ where: { userId }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] }),
    prisma.bet.findMany({ where: { userId }, select: { id: true, racerId: true, line: true, heat: { select: { id: true, label: true, racerIds: true } } } }),
    prisma.racerListEntry.findMany({ select: { id: true, name: true, pretend: true, user: { select: { status: true, chosenName: true } } } }),
    prisma.user.findMany({ where: { role: { not: "USER" } }, select: { id: true, displayName: true, chosenName: true } }),
    loadRaceNamer(),
    loadShownNames(),
  ]);
  // Redrawing deletes a race and its bets, which were refunded first. Only the ledger still knows about them.
  const refunded = new Set(entries.filter((l) => l.type === "REFUND_STAKE").map((l) => l.betId));
  let balanceCents = 0;
  return entries
    .map((l) => {
      balanceCents += l.amountCents;
      const bet = bets.find((b) => b.id === l.betId);
      const racer = racers.find((r) => r.id === bet?.racerId);
      const race = bet && raceNameOf(bet.heat);
      // Bets and results already say who did what elsewhere. Money moved by hand says which admin did it.
      const by = !l.betId && l.actorId !== userId ? staff.find((u) => u.id === l.actorId) : undefined;
      return {
        id: l.id,
        type: l.type,
        amountCents: l.amountCents,
        balanceCents,
        note: l.note,
        at: l.createdAt,
        bet: bet
          ? `${race}: ${racer ? names.racer(racer, racer.user?.status === "APPROVED" ? racer.user : null) : "?"}, ${lineLabel(bet.line, race, bet.heat.racerIds.length)}`
          : l.betId && refunded.has(l.betId)
            ? "Race redrawn, bet refunded"
            : null,
        by: by ? names.person(by) : null,
      };
    })
    .reverse();
}
