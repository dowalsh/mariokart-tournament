"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import useSWR, { mutate } from "swr";

import { Btn } from "@/components/Btn";

// Local-only identity switcher (works only with DEV_FAKE_AUTH=1, no Clerk keys, not production).
export default function DevPage() {
  const router = useRouter();
  const { data, error } = useSWR<{ clerkId: string; displayName: string; role: string; status: string }[]>("/api/dev/login");
  const [newId, setNewId] = useState("");
  async function become(clerkId: string) {
    await fetch("/api/dev/login", { method: "POST", body: JSON.stringify({ clerkId }) });
    await mutate("/api/me");
    router.push("/");
  }
  if (error) return <p className="p-6 text-muted">Dev sign-in is disabled.</p>;
  return (
    <div className="mx-auto max-w-md p-6">
      <h1 className="hud-title mb-2 text-3xl">DEV SIGN-IN</h1>
      <p className="mb-4 text-sm text-muted">Pretend to be anyone. Only works locally without Clerk keys.</p>
      <form className="mb-6 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (newId.trim()) become(`dev-${newId.trim().toLowerCase()}`); }}>
        <input className="input" placeholder="New identity, e.g. aoife" value={newId} onChange={(e) => setNewId(e.target.value)} />
        <Btn className="btn-gold shrink-0">Go</Btn>
      </form>
      <div className="flex flex-col gap-1">
        {data?.map((u) => (
          <Btn key={u.clerkId} className="flex justify-between rounded-xl bg-card px-3 py-2 text-left" onClick={() => become(u.clerkId)}>
            <span className="font-bold">{u.displayName}</span>
            <span className="text-xs text-muted">{u.role} · {u.status}</span>
          </Btn>
        ))}
      </div>
    </div>
  );
}
