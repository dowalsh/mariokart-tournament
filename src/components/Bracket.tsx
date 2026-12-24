"use client";
import Link from "next/link";
import { Avatar, StateBadge } from "@/components/ui";
import type { PublicState } from "@/lib/state";

// Where a race is at, in plain words, for the phone bracket.
const PROGRESS: Record<string, [string, string]> = {
  OPEN: ["NOT STARTED", "border-muted text-muted"],
  LOCKED: ["STARTED", "border-orange text-orange"],
  TENTATIVE: ["RESULT TO CONFIRM", "border-gold text-gold"],
  APPROVED: ["FINISHED", "border-go text-go"],
};

/** `links` (phones): each heat opens in Betting, where it's started and the result goes in. */
export function Bracket({ board, big, links }: { board: PublicState; big?: boolean; links?: boolean }) {
  const user = (id: string) => board.racers.find((u) => u.id === id);
  return (
    <div className="flex gap-3 overflow-x-auto p-4">
      {board.rounds.map((r) => (
        <div key={r.id} className={`flex shrink-0 flex-col gap-2 ${big ? "w-64" : links ? "w-60" : "w-52"}`}>
          <div className="text-[11px] font-extrabold tracking-[0.14em] text-cyan">{r.label.toUpperCase()}</div>
          {r.heatIds.map((hid) => {
            const h = board.heats.find((x) => x.id === hid)!;
            const order = h.result?.order ?? h.racers.map((x) => x.id);
            const [label, cls] = PROGRESS[h.state] ?? PROGRESS.OPEN;
            const body = (
              <>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-display text-sm text-gold">{h.label.toUpperCase()}</span>
                  {links ? <span className={`rounded-md border-[1.5px] px-1.5 py-0.5 text-[9px] font-extrabold tracking-[0.06em] ${cls}`}>{label}</span> : <StateBadge state={h.state} />}
                </div>
                {order.map((id, i) => (
                  <div key={id} className={`flex items-center gap-2 py-0.5 text-sm ${h.result && i < 2 ? "font-extrabold text-ink" : "text-muted"}`}>
                    <span className="w-4 text-center font-display text-xs">{h.result ? i + 1 : "·"}</span>
                    <Avatar user={user(id)} size={20} />
                    <span className="truncate">{user(id)?.name}</span>
                    {!links && h.result && !h.result.approved && i === 0 && <span className="ml-auto text-[9px] text-gold">TENT.</span>}
                  </div>
                ))}
                {links && <div className="mt-1 text-right text-xs font-bold text-cyan">{h.state === "APPROVED" ? "See result" : "Go to heat"} ›</div>}
              </>
            );
            return links ? (
              <Link key={hid} href={`/?heat=${hid}`} className="rounded-xl bg-card p-2.5">{body}</Link>
            ) : (
              <div key={hid} className="rounded-xl bg-card p-2">{body}</div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
