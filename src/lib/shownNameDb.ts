import { prisma } from "./db";
import { nameShortener } from "./shownName";

/** The shortener for everyone in the app: accounts (not rejected ones) and racers. */
export async function loadNameShortener() {
  const [users, racers] = await Promise.all([
    prisma.user.findMany({ where: { status: { not: "REJECTED" } }, select: { displayName: true } }),
    prisma.racerListEntry.findMany({ select: { name: true } }),
  ]);
  return nameShortener([...users.map((u) => u.displayName), ...racers.map((r) => r.name)]);
}
