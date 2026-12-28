"use client";
import { euro } from "@/lib/format";
import * as L from "@/lib/lmsr";
import { BETTING_OPENS } from "@/lib/phase";

const LINES = [
  { line: "WIN", label: "WIN", style: "bg-gold text-bg" },
  { line: "PROGRESS", label: "PROGRESS", style: "bg-go text-[#062014]" },
  { line: "ELIMINATED", label: "ELIM.", style: "border-2 border-hot bg-hot/15 text-ink" },
] as const;
const STAKE = 500;
const B = 10; // as in a Round 1 heat
const Q = L.openingQ([10, 7, 5, 4], B); // four made-up racers, best first

/** Pre-event only: a made-up race in the shape of HeatCard, so people can see what betting will look like. Nothing on it can be tapped. */
export function ExampleRace({ feeBps }: { feeBps: number }) {
  return (
    <section aria-label="Example race, not open yet" className="mx-1 rounded-2xl bg-panel/60 pb-3">
      <div className="flex items-end justify-between gap-2 px-3 pb-1.5 pt-3">
        <div className="min-w-0">
          <span className="block whitespace-nowrap text-[10px] font-extrabold leading-none tracking-[0.14em] text-cyan">WHAT BETTING LOOKS LIKE</span>
          <h2 className="hud-title mt-1 whitespace-nowrap text-[24px] leading-none">E.G. HEAT A</h2>
        </div>
        <span className="shrink-0 whitespace-nowrap rounded-md border-2 border-orange px-1.5 py-1 text-[11px] font-extrabold leading-none tracking-[0.08em] text-orange">🔒 NOT OPEN YET</span>
      </div>
      <div className="flex flex-col gap-1 px-2 opacity-50">
        {[0, 1, 2, 3].map((r) => (
          <div key={r}>
            {r === 2 && (
              <div className="mb-1 flex items-center gap-2 px-1 leading-none">
                <div className="flex-1 border-t-[3px] border-dashed border-gold" />
                <span className="text-[10px] font-extrabold tracking-[0.12em] text-gold">TOP 2 PROGRESS</span>
                <div className="flex-1 border-t-[3px] border-dashed border-gold" />
              </div>
            )}
            <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-center gap-1.5 rounded-xl bg-card p-1 pl-2">
              <div className="flex items-center gap-2">
                <span aria-hidden className="flex h-[30px] w-[30px] shrink-0 items-center justify-center rounded-lg bg-line2 font-display text-ink">?</span>
                <span className="text-sm font-extrabold">Racer ?</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {LINES.map(({ line, label, style }) => {
                  const q = L.quote(Q, B, L.bundle(4, r, line), STAKE, feeBps);
                  return (
                    <div key={line} className={`flex h-[50px] min-w-0 flex-col items-center justify-center gap-px rounded-[10px] ${style}`}>
                      <span className={`text-[9px] font-extrabold ${line === "ELIMINATED" ? "text-hot" : ""}`}>{label}</span>
                      <span className="font-display text-base leading-none">{L.stakeOdds(q.grossCents, STAKE)}</span>
                      <span className="text-[11px] font-bold">{euro(q.payoutCents)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        ))}
      </div>
      <p className="px-4 pt-2 text-xs text-muted">Made-up odds, and what a €5 bet would pay. <b className="text-cyan">{BETTING_OPENS}.</b></p>
    </section>
  );
}
