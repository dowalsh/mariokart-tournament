import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { getComments, isDylan } from "@/lib/comments";

export const dynamic = "force-dynamic";

/** ?limit=<n> for the newest n. ?public=1 leaves out private ones whoever asks (the TV, even if Dylan is signed in on it). What comes back depends on who's asking, so it's never cached. */
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const me = params.get("public") ? null : await getViewer();
  const viewer = me && { id: me.id, isDylan: await isDylan(me) };
  const data = await getComments(viewer, Number(params.get("limit") ?? 50));
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
