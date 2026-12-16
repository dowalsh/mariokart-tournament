"use client";
import { SignOutButton } from "@clerk/nextjs";
import { mutate } from "swr";
import { useAuthMode } from "./Providers";

export function SignOut() {
  const { clerk, fakeAuth } = useAuthMode();
  const cls = "text-sm font-bold text-muted underline";
  if (clerk) return <SignOutButton><button className={cls}>Sign out</button></SignOutButton>;
  if (fakeAuth)
    return (
      <button
        className={cls}
        onClick={async () => {
          await fetch("/api/dev/login", { method: "POST", body: JSON.stringify({ clerkId: null }) });
          mutate("/api/me");
        }}
      >
        Sign out (dev)
      </button>
    );
  return null;
}
