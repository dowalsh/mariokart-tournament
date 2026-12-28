"use client";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { SeedTag } from "@/components/Seed";
import { SlotCode, SlotRows } from "@/components/Slots";
import { Avatar } from "@/components/ui";
import { bracketPages, type BracketPage } from "@/lib/bracketPages";
import { finishing, type Finishing } from "@/lib/finishing";
import { ordinal } from "@/lib/format";
import { cameFrom, racesAfter } from "@/lib/progression";
import { raceName } from "@/lib/raceName";
import type { PublicState } from "@/lib/state";

// Where a race is at, in plain words.
const PROGRESS: Record<string, [string, string]> = {
  OPEN: ["NOT STARTED", "border-muted text-muted"],
  LOCKED: ["STARTED", "border-orange text-orange"],
  TENTATIVE: ["TO CONFIRM", "border-gold text-gold"],
  APPROVED: ["FINISHED", "border-go text-go"],
};

/** The bracket on phones: one round at a time. Swipe, or use the arrows. Opens on the round being raced. */
export function BracketPager({ board }: { board: PublicState }) {
  const pages = bracketPages(board.rounds);
  const current = board.rounds.length - 1; // a round is only published once the one before it is finished
  const [at, setAt] = useState(current);
  const [height, setHeight] = useState<number>();
  const strip = useRef<HTMLDivElement>(null);
  const seen = useRef<number | null>(null);

  const go = (i: number, smooth = true) => {
    const el = strip.current;
    const still = !smooth || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollTo({ left: i * el.clientWidth, behavior: still ? "instant" : "smooth" });
  };

  // Always open on the current round. The one exception is coming Back from a race, which returns to the round it's in:
  // the tap on the race leaves ?round= behind, and it's used once. A new round being published moves everyone on to it.
  useLayoutEffect(() => {
    if (seen.current === current) return;
    const param = new URLSearchParams(window.location.search).get("round");
    const back = seen.current === null && param ? parseInt(param, 10) - 1 : NaN;
    seen.current = current;
    const i = back >= 0 && back < pages.length ? back : current;
    setAt(i);
    go(i, false);
    if (param) window.history.replaceState(null, "", window.location.pathname);
  }, [current, pages.length]);
  const leave = () => window.history.replaceState(null, "", `${window.location.pathname}?round=${at + 1}`);

  // Tapping Racing or Bracket while already here counts as opening it too.
  useEffect(() => {
    const onTap = (e: MouseEvent) => {
      if ((e.target as Element).closest?.('a[href="/bracket"]')) go(current);
    };
    document.addEventListener("click", onTap);
    return () => document.removeEventListener("click", onTap);
  }, [current]);

  // Only as tall as the round you're on, so the final doesn't have eight heats' worth of space under it.
  useLayoutEffect(() => {
    const el = strip.current?.children[at] as HTMLElement | undefined;
    if (!el) return;
    const fit = () => setHeight(el.offsetHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [at, pages.length]);

  const onScroll = () => {
    const el = strip.current!;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== at && i >= 0 && i < pages.length) setAt(i);
  };

  const places = finishing(board).of;
  const page = pages[Math.min(at, pages.length - 1)];
  const heats = board.heats.filter((h) => page.heatIds?.includes(h.id));
  const done = heats.filter((h) => h.state === "APPROVED").length;
  return (
    <section aria-label="Rounds" className="pt-3">
      <div className="grid grid-cols-[76px_1fr_76px] items-center gap-2 px-4">
        <Arrow to={pages[at - 1]} dir="back" onClick={() => go(at - 1)} />
        <div aria-live="polite" className="text-center">
          <h2 className="font-display text-lg leading-tight text-gold">{page.short === "Heats" ? "ROUND 1 HEATS" : page.label.toUpperCase()}</h2>
          <p className="text-xs font-bold text-muted">{!page.heatIds ? "Places so far" : done === heats.length ? "All finished" : `${done} of ${heats.length} finished`}</p>
        </div>
        <Arrow to={pages[at + 1]} dir="next" onClick={() => go(at + 1)} />
      </div>
      <div aria-hidden className="mt-2 flex justify-center gap-1.5">
        {pages.map((p, i) => (
          <span key={p.key} className={`h-1.5 rounded-full transition-all ${i === at ? "w-6 bg-gold" : `w-1.5 ${p.heatIds ? "bg-muted" : "bg-line2"}`}`} />
        ))}
      </div>
      <div
        ref={strip}
        onScroll={onScroll}
        style={{ height }}
        className="flex min-h-[50vh] snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {pages.map((p, i) => (
          <div key={p.key} inert={i !== at} className="w-full shrink-0 snap-start snap-always p-4 pt-3">
            {p.heatIds ? (
              <div className={`grid gap-2.5 ${p.heatIds.length > 2 ? "grid-cols-2" : ""}`}>
                {p.heatIds.map((id) => <Race key={id} id={id} places={places} board={board} onOpen={leave} />)}
              </div>
            ) : (
              <div className={`grid gap-2.5 ${p.count > 2 ? "grid-cols-2" : ""}`}>
                {racesAfter(board, i, pages[i - 1].count).map((race, n) => (
                  <div key={n} className="min-w-0 rounded-xl border-2 border-dashed border-line2 p-2.5">
                    <div className="mb-1.5 font-display text-sm text-gold">{raceName({ number: i + 1, count: p.count }, n).toUpperCase()}</div>
                    <SlotRows race={race} name={(id) => board.racers.find((r) => r.id === id)?.name ?? "?"} />
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

function Arrow({ to, dir, onClick }: { to?: BracketPage; dir: "back" | "next"; onClick: () => void }) {
  if (!to) return <span />;
  const arrow = <span aria-hidden className="text-lg leading-none">{dir === "back" ? "‹" : "›"}</span>;
  return (
    <button type="button" aria-label={`Go to ${to.label}`} onClick={onClick} className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-cyan text-sm font-extrabold text-cyan">
      {dir === "back" && arrow}{to.short}{dir === "next" && arrow}
    </button>
  );
}

/** One race. Opens it in Betting, where it's started and the result goes in. */
function Race({ id, board, places, onOpen }: { id: string; places: Finishing["of"]; board: PublicState; onOpen: () => void }) {
  const h = board.heats.find((x) => x.id === id);
  if (!h) return null;
  const from = cameFrom(board, board.rounds.find((r) => r.heatIds.includes(id))?.number ?? 0);
  const [label, cls] = PROGRESS[h.state] ?? PROGRESS.OPEN;
  return (
    <Link href={`/?heat=${id}`} onNavigate={onOpen} className="min-w-0 rounded-xl bg-card p-2.5">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="font-display text-sm text-gold">{h.label.toUpperCase()}</span>
        <span className={`rounded-md border-[1.5px] px-1 py-0.5 text-[9px] font-extrabold tracking-[0.04em] ${cls}`}>{label}</span>
      </div>
      {(h.result?.order ?? h.racers.map((x) => x.id)).map((rid, i) => {
        const racer = board.racers.find((u) => u.id === rid);
        const out = h.label !== "Final" && places.get(rid)?.heatId === h.id ? places.get(rid)!.place : null;
        return (
          <div key={rid} className={`flex items-center gap-1.5 py-0.5 text-sm ${h.result && i < h.through ? "font-extrabold text-ink" : "text-muted"}`}>
            {h.result && <span className="w-3 shrink-0 text-center font-display text-xs">{i + 1}</span>}
            {!h.result && from.size > 0 && <SlotCode code={from.get(rid)?.code ?? "–"} />}
            <Avatar user={racer} size={20} />
            <span className="min-w-0 flex-1 truncate">{racer?.name}</span>
            {out ? <span className="shrink-0 text-xs font-extrabold">{ordinal(out)}</span> : <SeedTag board={board} id={rid} className="text-[9px]" />}
          </div>
        );
      })}
      <div className="mt-1 text-right text-xs font-bold text-cyan">{h.state === "APPROVED" ? "See result" : "Go to race"} ›</div>
    </Link>
  );
}
