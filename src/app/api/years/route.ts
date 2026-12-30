import { NextResponse } from "next/server";
import { getYears } from "@/lib/past";

export const dynamic = "force-dynamic";

/** Every past tournament, newest first: who won and what it raised. */
export async function GET() {
  return NextResponse.json(await getYears(), { headers: { "Cache-Control": "no-store" } });
}
