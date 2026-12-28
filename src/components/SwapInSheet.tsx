"use client";
import { useState } from "react";
import { act, ApiError } from "@/lib/client";
import type { PublicState } from "@/lib/state";
import { Btn } from "./Btn";
import type { HeatView } from "./HeatCard";
import { StaffTag } from "./Staff";
import { toast } from "./Toast";
import { Sheet, StateBadge } from "./ui";
import { WIIS, type Wii } from "@/lib/wii";


/** Marshals pick which Wii's heat makes way for this one. */
export function SwapInSheet({ heat, board, onClose }: { heat: HeatView; board: PublicState; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const name = (id: string) => board.racers.find((r) => r.id === id)?.name ?? "?";

  async function swap(slot: Wii, outHeatId: string | null) {
    setBusy(true);
    try {
      await act("swapHeatIn", { heatId: heat.id, slot, outHeatId });
      toast.ok(`${heat.label} is on ${board.event.wiiNames[slot]}`);
      onClose();
    } catch (e) {
      toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title={`Swap in ${heat.label}`}>
      <div className="mb-3"><StaffTag role="MARSHAL" /></div>
      <p className="mb-4 text-sm text-muted">Which heat should it replace? If that heat hasn&apos;t raced, it goes to the top of Up next and keeps its bets. A custom race waits for the same Wii.</p>
      <div className="flex flex-col gap-3">
        {/* The round's Wiis, and any other with a race on it. Admins can use the rest from Race controls. */}
        {WIIS.filter((s) => board.event.wiis.includes(s) || heat.forWii === s || board.heats.some((h) => h.wiiSlot === s)).map((slot) => {
          const wii = board.event.wiiNames[slot];
          const out = board.heats.find((h) => h.wiiSlot === slot);
          const blocked =
            out?.state === "LOCKED" ? "Race marked started. Unlock it first to swap it out."
            : out?.state === "TENTATIVE" ? "Race result is in. Approve it first to swap it out."
            : null;
          return (
            <div key={slot} className="flex flex-col gap-2 rounded-xl bg-card p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-display text-lg text-gold">{wii.toUpperCase()}{out ? ` · ${out.label.toUpperCase()}` : ""}</span>
                {out && <StateBadge state={out.state} lockedBy={out.lockedBy} />}
              </div>
              <p className="text-xs text-muted">{out ? out.racers.map((r) => name(r.id)).join(" · ") : "Nothing on it."}</p>
              {blocked && <p className="text-xs font-bold text-orange">{blocked}</p>}
              <Btn className="btn-staff w-full" disabled={busy || !!blocked} onClick={() => swap(slot, out?.id ?? null)}>
                {out ? `Swap out ${out.label}` : `Put it on ${wii}`}
              </Btn>
            </div>
          );
        })}
      </div>
    </Sheet>
  );
}
