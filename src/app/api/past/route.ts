import { NextResponse } from "next/server";
import { getViewer } from "@/lib/auth";
import { ActionError } from "@/lib/engine";
import { contestPast, getPast } from "@/lib/past";

export const dynamic = "force-dynamic";

/** ?year=2023, or the newest. */
export async function GET(req: Request) {
  const year = Number(new URL(req.url).searchParams.get("year"));
  return NextResponse.json(await getPast(year || undefined), { headers: { "Cache-Control": "no-store" } });
}

// Contesting a result needs no sign-in, so slow down anyone sending lots. Each server instance counts its own,
// which is enough for this; lib/past.ts also caps how many can be waiting.
const WINDOW_MS = 10 * 60_000;
const PER_WINDOW = 30; // people at the same house share an address
const recent = new Map<string, number[]>();
function tooMany(who: string) {
  const now = Date.now();
  for (const [k, at] of recent) if (now - at[at.length - 1] > WINDOW_MS) recent.delete(k);
  const mine = (recent.get(who) ?? []).filter((t) => now - t < WINDOW_MS);
  if (mine.length >= PER_WINDOW) return true;
  recent.set(who, [...mine, now]);
  return false;
}

export async function POST(req: Request) {
  try {
    const viewer = await getViewer();
    if (tooMany(viewer?.id ?? req.headers.get("x-forwarded-for")?.split(",")[0] ?? "?")) throw new ActionError("That's a lot at once. Try again in 10 minutes.", 429);
    await contestPast(viewer, await req.json().catch(() => null));
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof ActionError) return NextResponse.json({ error: e.message }, { status: e.status });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong." }, { status: 500 });
  }
}
