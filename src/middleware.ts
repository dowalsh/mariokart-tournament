import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";

// Everything is public (spec 1). Clerk only needs to see requests so that
// auth() works in API routes; permission checks live in lib/engine.ts.
const clerkOn = !!process.env.CLERK_SECRET_KEY && !!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;

export default clerkOn ? clerkMiddleware() : () => NextResponse.next();

export const config = {
  matcher: ["/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|webmanifest)).*)", "/(api|trpc)(.*)"],
};
