// Everyone who has raced or is racing this year, with their stats. Feeds the
// racers list and profiles. No balances or bets in here.
import { prisma } from "./db";
import { NEW_RACER, pastStats } from "./kartIq";
import { LIVE_HEAT } from "./engine";
import { photoUrl } from "./state";

export type RacerRow = Awaited<ReturnType<typeof getRacers>>[number];

export async function getRacers() {
  const [list, tournaments, placings, heats] = await Promise.all([
    prisma.racerListEntry.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, racing: true, user: { select: { id: true, status: true, photoVersion: true } } },
    }),
    prisma.pastTournament.findMany(),
    prisma.pastResult.findMany(),
    prisma.heat.findMany({ where: LIVE_HEAT, select: { racerIds: true } }),
  ]);
  const stats = pastStats(tournaments, placings);
  const inHeat = new Set(heats.flatMap((h) => h.racerIds));
  return list.map((r) => {
    const u = r.user?.status === "APPROVED" ? r.user : null;
    return {
      id: r.id,
      name: r.name,
      photo: u && photoUrl(u),
      userId: u?.id ?? null,
      racing: r.racing || inHeat.has(r.id),
      ...(stats.get(r.id) ?? NEW_RACER),
    };
  });
}
