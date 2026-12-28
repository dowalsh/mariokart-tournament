import { NextResponse } from "next/server";
import { getPastFacts } from "@/lib/pastFactsDb";

export const dynamic = "force-dynamic";

/** ?racers=id,id,id: facts from past years about the people in one race. */
export async function GET(req: Request) {
  const ids = (new URL(req.url).searchParams.get("racers") ?? "").split(",").filter(Boolean).slice(0, 12);
  return NextResponse.json(ids.length ? await getPastFacts(ids) : [], { headers: { "Cache-Control": "no-store" } });
}
