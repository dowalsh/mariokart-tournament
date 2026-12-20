import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET() {
  const list = await prisma.racerListEntry.findMany({ orderBy: { name: "asc" }, include: { user: { select: { id: true } } } });
  return NextResponse.json(list.map((e) => ({ id: e.id, name: e.name, claimed: !!e.user })));
}
