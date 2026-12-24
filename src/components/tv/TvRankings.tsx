import { useEffect, useRef } from "react";
import { Avatar } from "@/components/ui";
import { finishing } from "@/lib/finishing";
import { ordinal } from "@/lib/format";
import { shortName } from "@/lib/shortName";
import type { PublicState } from "@/lib/state";

const SPEED = 32; // pixels a second
const TONE = ["text-gold", "text-[#C9C6F0]", "text-orange"];

/** Everyone's final place, rolling up slowly and round again. Stays still if it all fits. */
export function TvRankings({ board }: { board: PublicState }) {
  const { ranking } = finishing(board);
  const box = useRef<HTMLDivElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const count = ranking.length;
  useEffect(() => {
    const list = roll.current?.firstElementChild as HTMLElement | undefined;
    if (!list || !box.current || list.offsetHeight <= box.current.offsetHeight) return;
    const copy = roll.current!.lastElementChild as HTMLElement;
    copy.style.display = "";
    const h = list.offsetHeight;
    const run = roll.current!.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${h}px)` }], { duration: (h / SPEED) * 1000, iterations: Infinity });
    return () => {
      run.cancel();
      copy.style.display = "none";
    };
  }, [count]);
  const rows = ranking.map(({ racerId, place }) => {
    const r = board.racers.find((x) => x.id === racerId);
    return (
      <div key={racerId} className="flex h-11 items-center gap-2.5 text-xl">
        <span className={`w-14 shrink-0 text-right font-display text-lg ${TONE[place - 1] ?? "text-muted"}`}>{ordinal(place)}</span>
        <Avatar user={r} size={32} />
        <span className="min-w-0 flex-1 truncate font-bold">{shortName(r?.name ?? "?", 18)}</span>
      </div>
    );
  });
  return (
    <div className="flex min-h-0 flex-1 flex-col rounded-2xl border-2 border-line bg-panel px-3 py-2.5">
      <h2 className="mb-1.5 shrink-0 text-[13px] font-extrabold tracking-[0.12em] text-cyan">FINAL RANKINGS</h2>
      <div ref={box} className="min-h-0 flex-1 overflow-hidden">
        <div ref={roll}>
          <div className="pb-8">{rows}</div>
          <div aria-hidden className="pb-8" style={{ display: "none" }}>{rows}</div>
        </div>
      </div>
    </div>
  );
}
