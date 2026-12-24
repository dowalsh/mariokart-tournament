"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Avatar } from "@/components/ui";
import type { PublicState } from "@/lib/state";

type Trial = PublicState["timeTrial"];

/** What being in the hotseat means right now. */
export function hotseatText(t: Trial) {
  const places = t.cut.places === 1 ? "the last place" : `the last ${t.cut.places} places`;
  return t.missing > 0
    ? `The slowest ${t.hotseat.length} so far. Sudden death, unless slower times come in.`
    : `All times are in: these ${t.hotseat.length} race sudden death for ${places}.`;
}

/** The red zone in the time trial table, plus a bar above the menu that jumps to it while it's off screen. */
export function Hotseat({ board, me, children }: { board: PublicState; me?: string | null; children: ReactNode }) {
  const t = board.timeTrial;
  const zone = useRef<HTMLElement>(null);
  const [off, setOff] = useState<"above" | "below" | null>(null);
  useEffect(() => {
    if (!zone.current) return;
    // The margins leave out the header, the menu and this bar, so a sliver of the zone doesn't count as seen.
    const io = new IntersectionObserver(
      ([e]) => setOff(e.isIntersecting ? null : e.boundingClientRect.top < 0 ? "above" : "below"),
      { rootMargin: "-120px 0px -200px 0px" },
    );
    io.observe(zone.current);
    return () => io.disconnect();
  }, []);
  const mine = !!me && t.hotseat.includes(me);
  return (
    <>
      <section ref={zone} aria-labelledby="hotseat" className="mt-3 scroll-mt-44 overflow-hidden rounded-2xl border-2 border-hot bg-hot/15">
        <div className="bg-hot px-3 py-2 text-bg">
          <h2 id="hotseat" className="font-display text-2xl italic leading-tight">🔥 HOTSEAT!</h2>
          <p className="text-sm font-extrabold">{hotseatText(t)}</p>
        </div>
        <ol className="px-2 [&>li:last-child>div]:border-0" start={t.rows.length - t.missing - t.hotseat.length + 1}>{children}</ol>
      </section>
      {off && (
        <button
          type="button"
          onClick={() => zone.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="fixed inset-x-0 bottom-[calc(54px+max(12px,env(safe-area-inset-bottom)))] z-20 mx-auto flex h-14 w-full max-w-md items-center gap-2 bg-hot px-4 text-bg"
        >
          <span aria-hidden className="text-2xl">🔥</span>
          <span className="flex shrink-0 flex-col text-left leading-tight">
            {mine && <span className="text-[11px] font-extrabold">YOU&apos;RE IN THE</span>}
            <span className="font-display text-lg italic leading-none">HOTSEAT!</span>
          </span>
          <span className="flex min-w-0 flex-1 justify-end gap-1 overflow-hidden" aria-hidden>
            {t.hotseat.slice(-4).map((id) => <Avatar key={id} user={board.racers.find((r) => r.id === id)} size={26} />)}
          </span>
          {t.hotseat.length > 4 && <span className="shrink-0 text-sm font-extrabold">+{t.hotseat.length - 4}</span>}
          <span aria-hidden className="text-xl font-extrabold">{off === "above" ? "↑" : "↓"}</span>
        </button>
      )}
    </>
  );
}
