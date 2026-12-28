"use client";
import { useState } from "react";
import { mutate } from "swr";
import { useMe } from "@/lib/client";
import { CONFIDENCE } from "@/lib/pastLayouts";
import { Btn, usePending } from "../Btn";
import { toast } from "../Toast";
import { Sheet } from "../ui";
import type { Target } from "./PastBracket";

const TEXT_MAX = 500; // lib/past.ts has the last word

/** Say a past result is wrong. It goes to the admins, and nobody needs to sign in. */
export function ContestSheet({ year, target, onClose }: { year: number; target: Target | null; onClose: () => void }) {
  const { data: me } = useMe();
  const [text, setText] = useState("");
  const [name, setName] = useState(""); // kept, so contesting a second result doesn't ask again
  const [sending, send] = usePending();
  const signedIn = !!me?.me;
  const submit = async () => {
    const r = await fetch("/api/past", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ targetId: target!.id, text, name }) }).catch(() => null);
    if (!r?.ok) return toast.err((await r?.json().catch(() => null))?.error ?? "Couldn't send that. Try again.");
    toast.ok("Sent to the admins");
    mutate("/api/admin");
    setText("");
    onClose();
  };
  return (
    <Sheet open={!!target} onClose={onClose} title="IS THIS WRONG?">
      {target && (
        <form onSubmit={(e) => { e.preventDefault(); send(submit); }}>
          <div className="rounded-xl bg-bg p-3">
            <p className="font-bold"><span className="text-gold">{year}</span> · {target.about}</p>
            {target.confidence && <p className="mt-1 text-sm text-muted"><b className="text-cyan">{CONFIDENCE[target.confidence].label}.</b> {target.source && `${target.source.replace(/\.$/, "")}.`}</p>}
          </div>
          <label className="label mt-4 block" htmlFor="contest">WHAT SHOULD IT SAY?</label>
          <textarea id="contest" className="input mt-1 min-h-[88px] resize-none py-2.5" rows={3} maxLength={TEXT_MAX} placeholder="Tell us what you remember" value={text} onChange={(e) => setText(e.target.value)} />
          {me && !signedIn && (
            <>
              <label className="label mt-3 block" htmlFor="contestName">YOUR NAME</label>
              <input id="contestName" className="input mt-1" autoComplete="name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
            </>
          )}
          <Btn className="btn-gold mt-4 w-full" busy={sending} disabled={!text.trim() || !me || (!signedIn && !name.trim())}>Send to the admins</Btn>
        </form>
      )}
    </Sheet>
  );
}
