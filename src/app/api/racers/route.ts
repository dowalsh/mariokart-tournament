import { NextResponse } from "next/server";
import { getRacers } from "@/lib/racers";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getRacers(), { headers: { "Cache-Control": "no-store" } });
}
