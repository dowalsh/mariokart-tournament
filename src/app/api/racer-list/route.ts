import { NextResponse } from "next/server";
import { getRacers } from "@/lib/racers";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Names to pick from when joining: everyone who has raced, plus anyone an admin added who hasn't claimed it yet. */
export async function GET() {
  const [racers, linked] = await Promise.all([
    getRacers(),
    prisma.user.findMany({ where: { racerListEntryId: { not: null } }, select: { racerListEntryId: true } }),
  ]);
  const claimed = new Set(linked.map((u) => u.racerListEntryId));
  return NextResponse.json(
    racers
      .filter((r) => r.appearances > 0 || !claimed.has(r.id))
      .map((r) => ({ id: r.id, name: r.realName, claimed: claimed.has(r.id), years: r.results.filter((x) => x.place).map((x) => x.year) })),
  );
}
