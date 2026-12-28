"use client";
import Link from "next/link";
import type { RacerRow } from "@/lib/racers";
import { KartIqIcon } from "./Icons";
import { KartIqChart } from "./KartIqChart";
import { Avatar, Empty, Sheet } from "./ui";

/** A racer's Kart IQ beside their odds. Tapping it opens how it got there. */
export function KartIqTag({ racer, onClick }: { racer: RacerRow; onClick: () => void }) {
  return (
    <button type="button" aria-haspopup="dialog" aria-label={`${racer.name}'s Kart IQ: ${racer.kartIq ?? "new"}. See it over time`} onClick={onClick} className="relative flex items-center gap-1.5 whitespace-nowrap after:absolute after:-inset-x-2 after:-inset-y-2.5">
      <KartIqIcon value={racer.kartIq} size={26} />
      <span className="font-display text-lg leading-none text-cyan">{racer.kartIq ?? "New"}</span>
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
