import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { getLedger } from "@/lib/ledger";

export const dynamic = "force-dynamic";

/** ?user=<id>: everything that ever moved one person's balance. Admins only. */
export async function GET(req: Request) {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "ADMIN") return NextResponse.json({ error: "Admins only" }, { status: 403 });
  const userId = new URL(req.url).searchParams.get("user");
  if (!userId) return NextResponse.json({ error: "Which person?" }, { status: 400 });
  return NextResponse.json(await getLedger(userId), { headers: { "Cache-Control": "no-store" } });
}
