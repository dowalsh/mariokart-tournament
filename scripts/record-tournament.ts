// Puts the finished tournament in DATABASE_URL on the record: past results (Kart IQ, badges, profiles) and /past.
//   npx tsx scripts/record-tournament.ts          says what would happen, saves nothing
//   npx tsx scripts/record-tournament.ts --save   replaces that year's record
// It never changes the night's own races, bets or balances.
import { recordTournament } from "../src/lib/record";
import { prisma } from "./_common";

async function main() {
  const flag = process.argv[2];
  if (flag && flag !== "--save") throw new Error("Usage: record-tournament.ts [--save]");
  const r = await prisma.$transaction((tx) => recordTournament(tx, !flag), { timeout: 60000, maxWait: 10000 });
  if ("problem" in r) throw new Error(r.problem);
  console.log(`Database: ${new URL(process.env.DATABASE_URL!).host}\n${flag ? "Saved" : "Check only"}: ${r.year}, ${r.racers} racers, ${r.races} races, ${r.times} times.`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
