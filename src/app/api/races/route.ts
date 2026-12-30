import { NextResponse } from "next/server";
import { getRaces } from "@/lib/past";

export const dynamic = "force-dynamic";

/** ?racers=id: every race on record they were in. With more than one id, every race at least two of them were in. */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("racers") ?? "").split(",").filter(Boolean).slice(0, 4);
  return NextResponse.json(ids.length ? await getRaces(ids) : [], { headers: { "Cache-Control": "no-store" } });
}
