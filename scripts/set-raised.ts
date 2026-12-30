// Saves what past tournaments raised for charity, in euro, in the database in DATABASE_URL.
//   npx tsx scripts/set-raised.ts 2025=650 2024=512.50
import { prisma } from "./_common";

async function main() {
  const rows = process.argv.slice(2).map((a) => {
    const m = /^(20\d\d)=(\d+(?:\.\d{1,2})?)$/.exec(a);
    if (!m) throw new Error(`"${a}" should look like 2025=650 or 2025=650.50`);
    return { year: Number(m[1]), raisedCents: Math.round(Number(m[2]) * 100) };
  });
  if (!rows.length) throw new Error("Usage: set-raised.ts 2025=650 2024=512.50");
  await prisma.$transaction(rows.map((r) => prisma.pastTournament.update({ where: { year: r.year }, data: { raisedCents: r.raisedCents } })));
  console.log(`Database: ${new URL(process.env.DATABASE_URL!).host}\nSaved: ${rows.map((r) => `${r.year} €${(r.raisedCents / 100).toFixed(2)}`).join(", ")}`);
}

main()
  .catch((e) => { console.error(e.message); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
