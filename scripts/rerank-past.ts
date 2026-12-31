// Puts past years' places in order of how far everyone got, then their place in their last race, then time trial.
// Only the database in DATABASE_URL. A round where any place isn't known is left as it is. Says what would change; add --save to do it.
//   npx tsx scripts/rerank-past.ts [--save]
import { prisma } from "./_common";

const STAGES = ["SUDDEN_DEATH", "QUALIFIER", "GROUP", "HEAT", "ELIMINATION", "QF", "SF", "FINAL"];
const LEAGUES = ["50cc", "100cc", "150cc"];

async function main() {
  const save = process.argv.includes("--save");
  const racers = await prisma.pastRacer.findMany({ include: { finishes: { include: { race: true } } } });
  const changes: { id: string; year: number; racerId: string | null; name: string; from: number; to: number }[] = [];
  for (const year of [...new Set(racers.map((r) => r.year))].sort()) {
    const field = racers.filter((r) => r.year === year);
    if (field.some((r) => !r.finishes.length)) { console.log(`${year}: no races on record, left alone`); continue; }
    const rows = field.map((r) => {
      const last = r.finishes.reduce((a, b) => (STAGES.indexOf(b.race.round) > STAGES.indexOf(a.race.round) ? b : a));
      return { r, round: `${r.league ?? ""} ${last.race.round}`, rank: (LEAGUES.indexOf(r.league ?? "") + 1) * 100 + STAGES.indexOf(last.race.round), at: last.place, ms: r.trialMs ?? Infinity };
    });
    for (const rank of [...new Set(rows.map((x) => x.rank))]) {
      const out = rows.filter((x) => x.rank === rank);
      if (out.some((x) => x.at === null)) { console.log(`${year}${out[0].round}: places not known, left alone`); continue; }
      const ahead = rows.filter((x) => x.rank > rank).length;
      const before = (a: (typeof out)[number], b: (typeof out)[number]) => a.at! < b.at! || (a.at === b.at && (a.ms < b.ms || (a.ms === b.ms && a.r.place < b.r.place)));
      for (const x of out) {
        const to = ahead + 1 + out.filter((y) => before(y, x)).length; // a tie on both keeps the order they were in, or stays joint
        if (to !== x.r.place) changes.push({ id: x.r.id, year, racerId: x.r.racerId, name: x.r.name, from: x.r.place, to });
      }
    }
  }
  changes.sort((a, b) => a.year - b.year || a.to - b.to);
  for (const c of changes) console.log(`${c.year} ${c.name}: ${c.from} to ${c.to}`);
  if (save)
    await prisma.$transaction(async (tx) => {
      for (const c of changes) {
        await tx.pastRacer.update({ where: { id: c.id }, data: { place: c.to, ...(c.year < 2026 ? { source: "By how far they got, then place in their last race, then time trial" } : {}) } });
        if (c.racerId) await tx.pastResult.update({ where: { racerId_year: { racerId: c.racerId, year: c.year } }, data: { place: c.to } });
      }
    }, { timeout: 60000 });
  console.log(`${new URL(process.env.DATABASE_URL!).host}: ${changes.length} places ${save ? "changed" : "would change"}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
