import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { getAdminState } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET() {
  const viewer = await getViewer();
  if (!viewer || viewer.role !== "ADMIN") return NextResponse.json({ error: "Admins only" }, { status: 403 });
  return NextResponse.json(await getAdminState(), { headers: { "Cache-Control": "no-store" } });
}
