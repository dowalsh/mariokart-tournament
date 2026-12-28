"use client";
import Link from "next/link";
import type { RacerRow } from "@/lib/racers";
import { KartIqChart } from "./KartIqChart";
import { Avatar, Empty, Sheet } from "./ui";

/** A racer's Kart IQ beside their odds. Tapping it opens how it got there. */
export function KartIqTag({ racer, onClick }: { racer: RacerRow; onClick: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" aria-label={`${racer.name}'s Kart IQ: ${racer.kartIq ?? "new"}. See it over time`} onClick={onClick} className="relative flex h-6 items-center gap-1.5 whitespace-nowrap after:absolute after:-inset-x-2 after:-bottom-1.5 after:top-0">
      <span className="text-[10px] font-extrabold tracking-[0.08em] text-muted">KART IQ</span>
      <span className="font-display text-base leading-none text-cyan">{racer.kartIq ?? "New"}</span>
      {racer.history.length > 0 && <svg aria-hidden viewBox="0 0 16 12" className="h-3 w-4 fill-none stroke-cyan" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1.5 10 6 5.5 9 8l5.5-6" /></svg>}
    </button>
  );
}

export function KartIqSheet({ racer, onClose }: { racer: RacerRow; onClose: () => void }) {
  return (
    <Sheet open onClose={onClose} title="Kart IQ">
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-card p-3">
        <Avatar user={racer} size={44} />
        <span className="min-w-0 flex-1 truncate text-lg font-extrabold">{racer.name}</span>
        <span className="font-display text-4xl leading-none text-cyan">{racer.kartIq ?? "New"}</span>
      </div>
      <h3 className="label mb-2">{racer.history.length ? "PLACES AND KART IQ" : "PAST RESULTS"}</h3>
      {racer.history.length ? <KartIqChart points={racer.history} results={racer.results} /> : <Empty>First tournament. No results yet.</Empty>}
      <Link href={`/racer/${racer.id}`} className="btn-ghost mt-4 flex w-full items-center justify-center">See full profile</Link>
    </Sheet>
  );
}
