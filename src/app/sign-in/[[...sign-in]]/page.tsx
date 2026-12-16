import { SignIn } from "@clerk/nextjs";
import { clerkEnabled } from "@/lib/auth";

export default function Page() {
  if (!clerkEnabled()) return <p className="p-6 text-muted">Sign-in isn&apos;t configured. Set the Clerk keys (see TODO.md).</p>;
  return <div className="flex min-h-screen items-center justify-center p-4"><SignIn /></div>;
}
