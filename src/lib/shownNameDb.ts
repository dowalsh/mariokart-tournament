import { prisma } from "./db";
import { shownNames } from "./shownName";

/** Everyone's shown names, worked out over all accounts (not rejected ones) and racers. */
export async function loadShownNames() {
  const [users, racers] = await Promise.all([
    prisma.user.findMany({ where: { status: { not: "REJECTED" } }, select: { displayName: true } }),
    prisma.racerListEntry.findMany({ select: { name: true } }),
  ]);
  return shownNames(users, racers);
}
