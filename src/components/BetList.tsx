"use client";
import { euro, LINE_LABEL, timeIE } from "@/lib/format";
import type { PublicState } from "@/lib/state";

export type BetRow = {
  id: string; heatNumber: number; heatLabel?: string; racerId: string; line: "WIN" | "PROGRESS" | "ELIMINATED";
  stakeCents: number; payoutIfWinCents: number; payoutCents: number; status: string; at: string | Date;
};

const STATUS: Record<string, string> = { OPEN: "text-cyan", WON: "text-go", LOST: "text-dim", VOIDED: "text-orange", REFUNDED: "text-orange" };

export function BetList({ bets, board, empty }: { bets: BetRow[]; board?: PublicState; empty: string }) {
  if (!bets.length) return <p className="text-sm text-muted">{empty}</p>;
  const name = (id: string) => board?.racers.find((u) => u.id === id)?.name ?? "?";
  return (
    <ul className="flex flex-col gap-1.5">
      {bets.map((b) => (
        <li key={b.id} className="flex items-center justify-between gap-2 rounded-xl bg-card px-3 py-2 text-sm">
          <div className="min-w-0">
            <div className="truncate font-bold">
              {euro(b.stakeCents)} {LINE_LABEL[b.line]} · {name(b.racerId)}
            </div>
            <div className="text-xs text-muted">{b.heatLabel ?? `Heat ${b.heatNumber}`} · {timeIE(b.at)}</div>
          </div>
          <div className="text-right">
            <div className={`text-[10px] font-extrabold tracking-wider ${STATUS[b.status]}`}>{b.status}</div>
            <div className="font-display">
              {b.status === "OPEN" ? `pays ${euro(b.payoutIfWinCents)}` : b.status === "WON" ? euro(b.payoutCents) : b.status === "LOST" ? "—" : `${euro(b.stakeCents)} back`}
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
