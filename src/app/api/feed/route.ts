import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { getFeed } from "@/lib/feed";

export const dynamic = "force-dynamic";

/** ?heat=<id> for one heat's thread, ?mine=1 for all of your own, or ?limit=<n> for the newest n of everything. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const heatId = q.get("heat");
  if (q.get("mine")) {
    const me = await getViewer();
    const mine = me ? await getFeed({ userId: me.id }) : { items: [], more: false };
    return NextResponse.json(mine, { headers: { "Cache-Control": "no-store" } });
  }
  const feed = await getFeed(heatId ? { heatId } : { limit: Number(q.get("limit") ?? 50) });
  return NextResponse.json(feed, { headers: { "Cache-Control": "no-store" } });
}
