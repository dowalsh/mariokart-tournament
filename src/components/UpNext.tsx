"use client";
import type { PublicState } from "@/lib/state";
import { StateBadge } from "./ui";

/** The next heats in the shared Up next queue (they drop onto whichever Wii frees up first). */
export function UpNext({ board, count = 2, big }: { board: PublicState; count?: number; big?: boolean }) {
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  const next = board.upNext.slice(0, count).map((id) => board.heats.find((h) => h.id === id)!).filter(Boolean);
  return (
    <div className={big ? "flex flex-col gap-2" : "flex flex-col gap-1.5"}>
      <div className={big ? "text-[15px] font-extrabold tracking-[0.12em] text-cyan" : "label"}>UP NEXT</div>
      {next.length === 0 ? (
        <p className={`${big ? "text-base" : "text-sm"} text-muted`}>Nothing queued. Waiting for the next round.</p>
      ) : (
        next.map((h) => (
          <div key={h.id} className={`rounded-xl bg-card ${big ? "px-3 py-2" : "px-3 py-2"}`}>
            <div className="flex items-center justify-between">
              <span className={`font-display text-gold ${big ? "text-lg" : "text-sm"}`}>{h.label.toUpperCase()}</span>
              <StateBadge state={h.state} lockedBy={h.lockedBy} />
            </div>
            <p className={`${big ? "text-base" : "text-xs"} text-muted`}>{h.racers.map((r) => name(r.id)).join(" · ")}</p>
          </div>
        ))
      )}
    </div>
  );
}
