import { NextResponse } from "next/server";
import { DEV_COOKIE, fakeAuthEnabled } from "@/lib/auth";
import { prisma } from "@/lib/db";

// Local development only: pretend to be any identity. Disabled in production
// and whenever Clerk keys are configured.
export async function GET() {
  if (!fakeAuthEnabled()) return NextResponse.json({ error: "Disabled" }, { status: 404 });
  const users = await prisma.user.findMany({ orderBy: { createdAt: "asc" }, select: { clerkId: true, displayName: true, role: true, status: true } });
  return NextResponse.json(users);
}

export async function POST(req: Request) {
  if (!fakeAuthEnabled()) return NextResponse.json({ error: "Disabled" }, { status: 404 });
  const { clerkId } = (await req.json()) as { clerkId: string | null };
  const res = NextResponse.json({ ok: true });
  if (clerkId) res.cookies.set(DEV_COOKIE, clerkId, { path: "/", httpOnly: true, sameSite: "lax" });
  else res.cookies.delete(DEV_COOKIE);
  return res;
}
