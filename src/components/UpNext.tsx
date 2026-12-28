"use client";
import type { PublicState } from "@/lib/state";
import { inFinal } from "@/lib/phase";
import { StateBadge } from "./ui";

/** The next heats in the shared Up next queue (they drop onto whichever Wii frees up first). Gone once the final is drawn. */
export function UpNext({ board, count = 2, big }: { board: PublicState; count?: number; big?: boolean }) {
  if (inFinal(board)) return null;
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  const next = board.upNext.slice(0, count).map((id) => board.heats.find((h) => h.id === id)!).filter(Boolean);
  return (
    <div className={big ? "flex flex-col gap-2" : "flex flex-col gap-1.5"}>
      {/* On the TV it goes in the card, which leaves more room for bets. */}
      {!big && <div className="label">UP NEXT</div>}
      {next.length === 0 ? (
        big ? (
          <p className="text-[15px] text-muted"><span className="mr-2 text-[13px] font-extrabold tracking-[0.12em] text-cyan">UP NEXT</span>Nothing queued</p>
        ) : (
          <p className="text-sm text-muted">Nothing queued. Waiting for the next round.</p>
        )
      ) : (
        next.map((h) => (
          <div key={h.id} className={`rounded-xl bg-card ${big ? "px-3 py-2" : "px-3 py-2"}`}>
            <div className="flex items-center justify-between">
              <span className={`font-display text-gold ${big ? "text-lg" : "text-sm"}`}>{big && <span className="mr-2 font-sans text-[13px] font-extrabold tracking-[0.12em] text-cyan">UP NEXT</span>}{h.label.toUpperCase()}</span>
              <StateBadge state={h.state} lockedBy={h.lockedBy} noBets={h.noBets} />
            </div>
            <p className={`${big ? "text-[15px] leading-snug" : "text-xs"} text-muted`}>{h.racers.map((r) => name(r.id)).join(" · ")}</p>
          </div>
        ))
      )}
    </div>
  );
}
