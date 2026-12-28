import "dotenv/config";
import { prisma } from "../src/lib/db";
import * as E from "../src/lib/engine";

export { prisma, E };

export const NAMES = [
  "Niamh", "Peter", "Dylan", "Rory", "Will", "Ciara", "Eoin", "Sinéad", "Tadhg", "Aoife", "Cian", "Orla",
  "Seán", "Clodagh", "Darragh", "Saoirse", "Fionn", "Róisín", "Oisín", "Caoimhe", "Conor", "Méabh", "Ruairí", "Aisling",
  "Donal", "Gráinne", "Pádraig", "Éabha", "Colm", "Nuala", "Diarmuid", "Ailbhe",
];
export const BETTORS = ["Mam", "Dad", "Granny", "Aunt Mary", "Uncle Joe", "Fr. Ted", "Mrs Doyle", "Barry"];

export function assertLocalDb() {
  const url = process.env.DATABASE_URL ?? "";
  if (process.env.NODE_ENV === "production" || !/localhost|127\.0\.0\.1/.test(url)) {
    console.error("Refusing to run: this script wipes the database and only runs against a localhost DATABASE_URL.");
    process.exit(1);
  }
}

export async function wipe() {
  await prisma.$executeRawUnsafe(
    `TRUNCATE "LedgerEntry","TimelineEvent","ResultVote","Result","Bet","Heat","Round","TopUpRequest","CashOut","Shout","User","RacerListEntry","PastTournament","Event" CASCADE`,
  );
}

/** 1 admin + 32 racers (on the list) + 8 bettors, all approved. */
export async function seedPeople() {
  await E.getEvent();
  const admin0 = await E.join("dev-admin", "admin@dev.local", { displayName: "Admin Dylan", isRacer: false }, true);
  // Odds ratings that give odds weights of 3 to 10.
  await prisma.racerListEntry.createMany({ data: NAMES.map((n, i) => ({ name: n, oddsRating: 20 * Math.log((i % 8) + 3) })) });
  const list = await prisma.racerListEntry.findMany();
  const racers = [];
  for (const n of NAMES) {
    const entry = list.find((e) => e.name === n)!;
    const slug = n.normalize("NFD").replace(/[^a-zA-Z]/g, "").toLowerCase();
    racers.push(await E.join(`dev-${slug}`, null, { displayName: n, isRacer: true, racerListEntryId: entry.id }, false));
  }
  const bettors = [];
  for (const n of BETTORS) {
    const slug = n.replace(/[^a-zA-Z]/g, "").toLowerCase();
    bettors.push(await E.join(`dev-${slug}`, null, { displayName: n, isRacer: false }, false));
  }
  const admin = (await prisma.user.findUnique({ where: { id: admin0.id } }))!;
  for (const u of [admin, ...racers, ...bettors]) await E.approveSignup(admin, u.id);
  // Re-read: approval linked each racer account to its racer on the list.
  const fresh = (xs: { id: string }[]) => Promise.all(xs.map((x) => prisma.user.findUniqueOrThrow({ where: { id: x.id } })));
  return { admin, racers: await fresh(racers), bettors: await fresh(bettors) };
}
