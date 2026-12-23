import { cookies } from "next/headers";
import { prisma } from "./db";

/** Local-only fake sign-in, for running the app with no Clerk keys. Never on in production. */
export function fakeAuthEnabled(): boolean {
  return (
    process.env.NODE_ENV !== "production" &&
    process.env.DEV_FAKE_AUTH === "1" &&
    !process.env.CLERK_SECRET_KEY
  );
}

export function clerkEnabled(): boolean {
  return !!process.env.CLERK_SECRET_KEY && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
}

export const DEV_COOKIE = "kart_dev_identity";

/** The signed-in identity (Clerk user id, or the fake dev id), or null. */
export async function getAuthIdentity(): Promise<{ clerkId: string; email: string | null } | null> {
  if (fakeAuthEnabled()) {
    const id = (await cookies()).get(DEV_COOKIE)?.value;
    return id ? { clerkId: id, email: `${id}@dev.local` } : null;
  }
  if (!clerkEnabled()) return null;
  const { auth } = await import("@clerk/nextjs/server");
  const { userId } = await auth();
  if (!userId) return null;
  // Email is fetched lazily in getAuthEmail, to avoid a Clerk API call on every request.
  return { clerkId: userId, email: null };
}

/** First and last name from the Clerk account (null if not set, or with fake auth). */
export async function getAuthName(): Promise<string | null> {
  if (!clerkEnabled() || fakeAuthEnabled()) return null;
  const { currentUser } = await import("@clerk/nextjs/server");
  const u = await currentUser();
  const name = [u?.firstName, u?.lastName].filter(Boolean).join(" ").trim();
  return name || null;
}

export async function getAuthEmail(): Promise<string | null> {
  if (fakeAuthEnabled()) {
    const id = (await cookies()).get(DEV_COOKIE)?.value;
    return id ? `${id}@dev.local` : null;
  }
  if (!clerkEnabled()) return null;
  const { currentUser } = await import("@clerk/nextjs/server");
  const u = await currentUser();
  return u?.primaryEmailAddress?.emailAddress ?? u?.emailAddresses?.[0]?.emailAddress ?? null;
}

export async function getViewer() {
  const ident = await getAuthIdentity();
  if (!ident) return null;
  return prisma.user.findUnique({ where: { clerkId: ident.clerkId } });
}

export function isAdminEmail(email: string | null): boolean {
  if (!email) return false;
  const list = (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(email.toLowerCase());
}
