// Loads past brackets (every race, place, time trial and how sure we are) into the database in DATABASE_URL.
//   npx tsx scripts/load-past-brackets.ts past-brackets.json          says what would happen, saves nothing
//   npx tsx scripts/load-past-brackets.ts past-brackets.json --save   replaces each year in the file
// It only touches the /past tables, never Kart IQ or past results. Keep the file out of the repo: it has real names in it.
import { readFileSync } from "node:fs";
import { loadPastBrackets } from "../src/lib/past";
import { prisma } from "./_common";

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file || (flag && flag !== "--save")) throw new Error("Usage: load-past-brackets.ts past-brackets.json [--save]");
  const save = flag === "--save";
  const r = await loadPastBrackets(readFileSync(file, "utf8"), !save);
  console.log(`Database: ${new URL(process.env.DATABASE_URL!).host}\n${save ? "Saved" : "Check only"}:`);
  for (const y of r.years) console.log(`  ${y.year}: ${y.racers} racers, ${y.races} races, ${y.places} places, ${y.times} times`);
  if (r.unlinked.length) console.log(`Not on this year's list, so names only: ${r.unlinked.join(", ")}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
