import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { getComments, isDylan } from "@/lib/comments";

export const dynamic = "force-dynamic";

/** ?limit=<n> for the newest n. What comes back depends on who's asking, so it's never cached. */
export async function GET(req: Request) {
  const me = await getViewer();
  const viewer = me && { id: me.id, isDylan: await isDylan(me) };
  const data = await getComments(viewer, Number(new URL(req.url).searchParams.get("limit") ?? 50));
  return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
}
