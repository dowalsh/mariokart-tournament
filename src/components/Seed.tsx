import { isTopSeed } from "@/lib/timeTrial";
import type { PublicState } from "@/lib/state";

// Cyan, as gold, silver and bronze are only for results.
/** Marks a top seed (one of the fastest in the time trial), wherever racers are listed. `full` spells it out. */
export function SeedTag({ board, id, full, className = "text-[10px]" }: { board: PublicState; id: string; full?: boolean; className?: string }) {
  if (!isTopSeed(board, id)) return null;
  return (
    <span className={`inline-block shrink-0 whitespace-nowrap rounded-[0.35em] bg-cyan px-[0.4em] py-[0.2em] font-extrabold leading-none text-bg ${className}`}>
      {full ? "TOP SEED" : <><span aria-hidden>⚡</span><span className="sr-only">Top seed</span></>}
    </span>
  );
}

/** What being a top seed means right now. */
export function topSeedText(t: PublicState["timeTrial"]) {
  return `The ${t.seedCount} fastest${t.open && t.missing > 0 ? " so far" : ""}. One goes into each heat, so they can't meet in Round 1.`;
}
