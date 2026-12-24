// Loads past tournaments straight into the database in DATABASE_URL.
//   npx tsx scripts/load-past-results.ts results.csv          says what would happen, saves nothing
//   npx tsx scripts/load-past-results.ts results.csv --save   saves it
// Keep the CSV out of the repo: it has real names in it.
import { readFileSync } from "node:fs";
import { E, prisma } from "./_common";

async function main() {
  const [file, flag] = process.argv.slice(2);
  if (!file || (flag && flag !== "--save")) throw new Error("Usage: load-past-results.ts results.csv [--save]");
  const save = flag === "--save";
  const r = await E.loadPastResults(readFileSync(file, "utf8"), !save);
  console.log(`Database: ${new URL(process.env.DATABASE_URL!).host}`);
  console.log(`${save ? "Saved" : "Check only"}: ${r.years.join(", ")}. ${r.matched} already on the list, ${r.added.length} added, not in the draw.`);
  if (r.added.length) console.log(`Added: ${r.added.join(", ")}`);
  for (const s of r.similar) console.log(`Same person? ${s.name} / ${s.listed.join(", ")}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
