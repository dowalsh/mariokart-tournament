"use client";
import { canRace } from "@/lib/phase";
import { euro } from "@/lib/format";
import { raceKicker } from "@/lib/raceName";
import type { PublicState } from "@/lib/state";
import { isWii } from "@/lib/wii";
import type { HeatView } from "./HeatCard";
import { Avatar, StateBadge, FoldArrow } from "./ui";

/** Gold, silver and bronze: only ever for actual results. */
export const rankColor = ["text-medal [text-shadow:2px_2px_0_#FF3D8B]", "text-[#C9C6F0] [text-shadow:2px_2px_0_#3DE0FF]", "text-orange", "text-muted"];

/** Everything staked on a race, on every line. The folded and open cards both use this, so they always match. */
export function MoneyTotal({ heat }: { heat: HeatView }) {
  const total = heat.racers.reduce((s, r) => s + r.plusCents + r.minusCents, 0);
  return (
    <span className="flex flex-col items-end gap-1">
      <span className="font-display text-xl leading-none text-go">{euro(total, { total: true })}</span>
      <span className="text-[10px] font-bold tracking-[0.08em] text-muted">MONEY ON</span>
    </span>
  );
}

/** The top of a race on the ALL tab: who's racing (in finishing order once it's final) and how much money is on it.
 *  Open, the line-up is in the card below, so it goes from here. The rest stays put, so a second tap on the triangle folds it. */
export function HeatSummary({ heat, board, myRacerId, open, onToggle }: { heat: HeatView; board: PublicState; myRacerId?: string | null; open: boolean; onToggle: () => void }) {
  const wii = isWii(heat.wiiSlot) ? board.event.wiiNames[heat.wiiSlot] : null;
  const order = heat.state === "APPROVED" ? heat.result?.order : undefined;
  return (
    <button type="button" aria-expanded={open} onClick={onToggle} className="mx-3 flex flex-col gap-2.5 rounded-2xl bg-panel p-3 text-left">
      <span className="flex w-full items-start justify-between gap-3">
        <span className="flex min-w-0 flex-col gap-1">
          <span className="font-display text-xl leading-none text-gold">{heat.label.toUpperCase()}</span>
          {heat.track && <span className="text-sm font-extrabold leading-tight">{heat.track}</span>}
          <span className="text-[10px] font-extrabold tracking-[0.1em] text-cyan">{raceKicker(heat, wii)}</span>
          {!canRace(board.event.status, heat) && heat.state === "OPEN" ? (
            <span className="text-[10px] font-extrabold tracking-[0.1em] text-cyan">PRE-RACE</span>
          ) : (
            <StateBadge state={heat.state} lockedBy={heat.lockedBy} noBets={heat.noBets} />
          )}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {heat.noBets ? (
            <span className="text-xs font-bold text-muted">No betting</span>
          ) : (
            <MoneyTotal heat={heat} />
          )}
          <FoldArrow open={open} className="text-muted" />
        </span>
      </span>
      {!open && (
        <span className="grid w-full grid-cols-2 gap-x-3 gap-y-1.5">
          {(order ?? heat.racers.map((r) => r.id)).map((id, i) => {
            const u = board.racers.find((x) => x.id === id);
            return (
              <span key={id} className="flex min-w-0 items-center gap-2">
                {order && <span className={`w-4 shrink-0 text-center font-display text-lg italic leading-none ${rankColor[i]}`}>{i + 1}</span>}
                <Avatar user={u} size={24} />
                <span className={`truncate text-sm font-bold ${id === myRacerId ? "text-pinksoft" : ""}`}>{u?.name ?? "?"}</span>
              </span>
            );
          })}
        </span>
      )}
    </button>
  );
}
