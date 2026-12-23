import { NextResponse } from "next/server";
import { getAuthIdentity, getAuthName, getViewer } from "@/lib/auth";
import { getMe } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET() {
  const ident = await getAuthIdentity();
  if (!ident) return NextResponse.json({ signedIn: false, me: null });
  const viewer = await getViewer();
  if (!viewer) return NextResponse.json({ signedIn: true, me: null, accountName: await getAuthName() });
  return NextResponse.json({ signedIn: true, me: await getMe(viewer.id) }, { headers: { "Cache-Control": "no-store" } });
}
