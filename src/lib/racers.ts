// Everyone who has raced or is racing this year, with their stats. Feeds the
// racers list and profiles. No balances or bets in here.
import { prisma } from "./db";
import { NEW_RACER, pastStats } from "./kartIq";
import { inDraw, racingCheck } from "./racing";
import { loadShownNames } from "./shownNameDb";
import { photoUrl } from "./state";

export type RacerRow = Awaited<ReturnType<typeof getRacers>>[number];

export async function getRacers() {
  const [list, tournaments, placings, round1, names] = await Promise.all([
    prisma.racerListEntry.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true, kartIqSet: true, drawOverride: true, pretend: true, user: { select: { id: true, status: true, photoVersion: true, chosenName: true } } },
    }),
    prisma.pastTournament.findMany(),
    prisma.pastResult.findMany(),
    prisma.round.findFirst({ where: { number: 1, status: "PUBLISHED" }, select: { heats: { select: { racerIds: true } } } }),
    loadShownNames(),
  ]);
  const stats = pastStats(tournaments, placings);
  const racing = racingCheck(round1?.heats ?? null);
  return list.map((r) => {
    const u = r.user?.status === "APPROVED" ? r.user : null;
    const s = stats.get(r.id) ?? NEW_RACER;
    // New racers have no Kart IQ. The odds rating an admin gives them stays out of here: everyone can read this.
    const exact = s.kartIqExact === null ? null : r.kartIqSet ?? s.kartIqExact;
    return {
      ...s,
      kartIq: exact === null ? null : Math.round(exact),
      kartIqExact: exact,
      // The chart ends on the number shown, so one an admin set gets its own last point.
      history: r.kartIqSet !== null && s.history.length ? [...s.history, { year: null, kartIq: r.kartIqSet, raced: false }] : s.history,
      id: r.id,
      name: names.racer(r, u),
      realName: r.name,
      photo: u && photoUrl(u),
      userId: u?.id ?? null,
      racing: racing({ id: r.id, inDraw: inDraw(r) }),
    };
  });
}
