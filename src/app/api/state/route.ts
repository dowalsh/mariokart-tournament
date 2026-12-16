import { NextResponse } from "next/server";
import { getPublicState } from "@/lib/state";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getPublicState(), { headers: { "Cache-Control": "no-store" } });
}
