"use client";
import { useState } from "react";
import { act, ApiError } from "@/lib/client";
import { ordinal } from "@/lib/format";
import type { PublicState } from "@/lib/state";
import type { HeatView } from "./HeatCard";
import { Btn } from "./Btn";
import { StaffTag } from "./Staff";
import { toast } from "./Toast";
import { Avatar, Sheet } from "./ui";

// Tap racers 1st to last, review, submit (spec J5). Admins reuse it to edit an approved result.
export function ResultSheet({ heat, board, mode, onClose }: { heat: HeatView; board: PublicState; mode: "submit" | "edit"; onClose: () => void }) {
  const [order, setOrder] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const user = (id: string) => board.racers.find((u) => u.id === id);
  const done = order.length === heat.racers.length;

  async function submit() {
    setBusy(true);
    try {
      await act(mode === "edit" ? "editResult" : "submitResult", { heatId: heat.id, order });
      toast.ok(mode === "edit" ? "Result edited and re-settled" : "Result submitted (tentative)");
      onClose();
    } catch (e) {
      toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title={mode === "edit" ? `Edit ${heat.label} result` : `${heat.label} result`}>
      {mode === "edit" && <div className="mb-3"><StaffTag role="ADMIN" /></div>}
      <p className="mb-3 text-sm text-muted">
        {done ? "Check the order, then submit." : `Tap who finished ${ordinal(order.length + 1)}${heat.suddenDeath ? "" : " in the GP standings"}.`}
      </p>
      <div className="mb-4 grid grid-cols-2 gap-2">
        {heat.racers.map((r) => {
          const pos = order.indexOf(r.id);
          return (
            <Btn
              key={r.id}
              onClick={() => setOrder((o) => (pos >= 0 ? o.slice(0, pos) : [...o, r.id]))}
              className={`flex h-16 items-center gap-2 rounded-xl border-2 px-2 text-left ${pos >= 0 ? "border-gold bg-cardhi" : "border-line bg-card"}`}
            >
              <Avatar user={user(r.id)} size={36} />
              <span className="flex-1 truncate font-extrabold">{user(r.id)?.name}</span>
              {pos >= 0 && <span className="font-display text-xl italic text-gold">{pos + 1}</span>}
            </Btn>
          );
        })}
      </div>
      {mode === "edit" && (
        <p className="mb-3 text-xs text-orange">Old payouts and the house result are reversed and recalculated. Balances may go negative.</p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Btn className="btn-ghost" onClick={() => setOrder([])}>Reset</Btn>
        <Btn className={mode === "edit" ? "btn-staff" : "btn-gold"} disabled={!done || busy} onClick={submit}>Submit</Btn>
      </div>
    </Sheet>
  );
}
