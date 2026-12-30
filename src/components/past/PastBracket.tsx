"use client";
import { useLayoutEffect, useRef, useState } from "react";
import { ordinal } from "@/lib/format";
import type { Past, PastFinishView, PastRacerView, PastRaceView } from "@/lib/past";
import { MatchupAnalysis } from "../MatchupAnalysis";
import { CONFIDENCE, pastLayout, type Column, type Confidence, type Tone } from "@/lib/pastLayouts";

// The shared pieces of every past bracket. Which columns a year has is in lib/pastLayouts.ts.

const TONE: Record<Tone, { head: string; body: string }> = {
  orange: { head: "bg-orange text-bg", body: "lg:bg-[#4a2a18]" },
  blue: { head: "bg-[#3D6BFF] text-ink", body: "lg:bg-[#16235a]" },
  silver: { head: "bg-[#C9CEE8] text-bg", body: "lg:bg-[#30335a]" },
  purple: { head: "bg-[#7B3DFF] text-ink", body: "lg:bg-[#2d1a63]" },
  pink: { head: "bg-[#E03DDF] text-bg", body: "lg:bg-[#43184d]" },
  green: { head: "bg-go text-bg", body: "lg:bg-[#1a4a3c]" },
};
const PLACE = ["text-medal", "text-[#D5D8F0]", "text-[#E08A4E]", "text-muted"];

/** Something that can be contested. */
export type Target = { id: string; about: string; confidence?: Confidence; source?: string | null };
type Contest = (t: Target) => void;

const placed = (r: PastRacerView) => `${r.joint ? "=" : ""}${ordinal(r.place)}`;

function Mark({ c }: { c: Confidence }) {
  const { mark, label } = CONFIDENCE[c];
  return mark ? <sup className="ml-px text-[0.7em] leading-none text-cyan"><span aria-hidden>{mark}</span><span className="sr-only"> ({label.toLowerCase()})</span></sup> : null;
}

/** Every past result is one of these: tap it to say it's wrong. */
function Row({ target, onContest, faded, className = "", children }: { target: Target; onContest: Contest; faded?: boolean; className?: string; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      onClick={() => onContest(target)}
      className={`flex min-h-9 w-full items-center gap-1.5 rounded-lg px-1.5 text-left hover:bg-line active:bg-line ${faded ? "text-muted" : "font-bold text-ink"} ${className}`}
    >
      {children}
    </button>
  );
}

/** Tapping a racer or the race's name is for contesting it, so this has its own button. Not for a race with nobody to compare. */
function Matchup({ race, racers, year }: { race: PastRaceView; racers: Map<string, PastRacerView>; year: number }) {
  const people = race.finishes.map((f) => { const r = racers.get(f.racerId)!; return { id: r.racerId ?? r.id, name: r.name, photo: r.photo, listed: !!r.racerId }; });
  if (people.filter((p) => p.listed).length < 2) return null;
  return <MatchupAnalysis race={{ label: `${year} ${race.label}`, racers: people }} racers={people} className="mt-0.5 w-full justify-center border-t border-line pt-1" />;
}

function RaceCard({ year, race, racers, seeding, onContest }: { year: number; race: PastRaceView; racers: Map<string, PastRacerView>; seeding?: boolean; onContest: Contest }) {
  const final = race.round === "FINAL";
  return (
    <div className={`min-w-0 rounded-xl border-2 bg-card p-1.5 ${final ? "border-gold" : "border-line"}`}>
      <Row target={{ id: race.id, about: race.label }} onContest={onContest} className="font-display !font-normal !text-gold">{race.label.replace(/^150cc /, "").toUpperCase()}</Row>
      <ol>
        {race.finishes.map((f) => <li key={f.id}><Finish f={f} race={race} racer={racers.get(f.racerId)!} final={final} seeding={seeding} onContest={onContest} /></li>)}
      </ol>
      <Matchup race={race} racers={racers} year={year} />
    </div>
  );
}

function Finish({ f, race, racer, final, seeding, onContest }: { f: PastFinishView; race: PastRaceView; racer: PastRacerView; final: boolean; seeding?: boolean; onContest: Contest }) {
  const out = !seeding && !final && f.through === false;
  const tag = out ? placed(racer) : race.round === "GROUP" ? racer.league : null;
  const about = `${race.label}: ${racer.name}, ${f.place ? ordinal(f.place) : "place not known"}`;
  return (
    <Row target={{ id: f.id, about, confidence: f.confidence, source: f.source }} onContest={onContest} faded={out} className={final ? "py-1.5" : "text-[13px] lg:text-sm"}>
      <span className={`shrink-0 text-center font-display font-normal ${final ? "w-11 text-xl lg:text-lg" : "w-4"} ${f.place ? PLACE[f.place - 1] : f.through ? "text-go" : "text-muted"}`}>
        {f.place ? (final ? ordinal(f.place) : f.place) : <><span aria-hidden>•</span><span className="sr-only">Place not known{f.through ? ", went through" : ""}</span></>}
      </span>
      <span className="min-w-0 flex-1">
        <span className={`block break-words leading-tight ${final ? "text-lg font-extrabold lg:text-base" : ""}`}>{racer.name}<Mark c={f.confidence} /></span>
        {f.character && <span className="block truncate text-xs font-normal text-muted">{f.character} · {f.points} points</span>}
      </span>
      {tag && <span className="shrink-0 text-xs font-extrabold text-muted">{tag}</span>}
    </Row>
  );
}

function Standings({ racers, note, onContest }: { racers: PastRacerView[]; note?: string; onContest: Contest }) {
  return (
    <div className="min-w-0 rounded-xl border-2 border-line bg-card p-1.5">
      {note && <p className="px-1.5 pb-1 pt-1.5 text-xs font-semibold text-muted">{note}</p>}
      <ol>
        {racers.map((r) => (
          <li key={r.id}>
            <Row target={{ id: r.id, about: `${r.name}, ${ordinal(r.place)} overall`, confidence: r.confidence, source: r.source }} onContest={onContest} className="text-sm !font-semibold">
              <span className={`w-11 shrink-0 font-display text-[13px] font-normal ${PLACE[r.place - 1] ?? "text-muted"}`}>{placed(r)}</span>
              <span className="min-w-0 flex-1 break-words leading-tight">{r.name}</span>
            </Row>
          </li>
        ))}
      </ol>
    </div>
  );
}

function Champion({ name }: { name: string }) {
  return (
    <div className="py-2 text-center">
      <svg aria-hidden viewBox="0 0 24 18" className="mx-auto w-20"><path d="M2 16 1 4l6 5 5-8 5 8 6-5-1 12z" fill="#FFD23D" /></svg>
      <p className="font-display italic text-go">CHAMPION</p>
      <p className="font-display text-3xl text-gold">{name.toUpperCase()}</p>
    </div>
  );
}

function ColumnBody({ col, past, racers, onContest }: { col: Column; past: Past; racers: Map<string, PastRacerView>; onContest: Contest }) {
  if (col.kind === "standings") return <Standings racers={past.racers.filter((r) => !col.league || r.league === col.league)} note={col.note} onContest={onContest} />;
  const races = past.races.filter((r) => r.round === col.round && r.league === (col.league ?? null));
  const winner = col.round === "FINAL" && past.racers.find((r) => r.place === 1);
  return (
    <>
      {winner && <Champion name={winner.name} />}
      <div className={`grid gap-2.5 ${races.length > 2 ? "grid-cols-2" : ""} ${col.wide ? "" : "lg:grid-cols-1"}`}>
        {races.map((r) => <RaceCard key={r.id} year={past.year} race={r} racers={racers} seeding={col.seeding} onContest={onContest} />)}
      </div>
    </>
  );
}

/** One round at a time on a phone (swipe, or use the arrows), all side by side on a big screen. Opens on the final. */
export function PastBracket({ past, onContest }: { past: Past; onContest: Contest }) {
  const cols = pastLayout(past.year);
  const last = cols.length - 1;
  const [at, setAt] = useState(last);
  const [height, setHeight] = useState<number>();
  const [big, setBig] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const racers = new Map(past.racers.map((r) => [r.id, r]));

  const go = (i: number, smooth = true) => {
    const el = strip.current;
    const still = !smooth || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el?.scrollTo({ left: i * el.clientWidth, behavior: still ? "instant" : "smooth" });
  };
  useLayoutEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px)");
    const fit = () => {
      setBig(mq.matches);
      if (!mq.matches) go(last, false);
    };
    fit();
    mq.addEventListener("change", fit);
    return () => mq.removeEventListener("change", fit);
  }, [last]);
  // Only as tall as the round you're on. On a big screen the height is ignored.
  useLayoutEffect(() => {
    const el = strip.current?.children[at] as HTMLElement | undefined;
    if (!el) return;
    const fit = () => setHeight(el.offsetHeight);
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [at]);
  const onScroll = () => {
    const el = strip.current!;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    if (i !== at && i >= 0 && i <= last) setAt(i);
  };

  return (
    <section aria-label={`${past.year} bracket`}>
      {last > 0 && (
        <div className="lg:hidden">
          <div className="grid grid-cols-[84px_1fr_84px] items-center gap-2 px-4">
            <Arrow to={cols[at - 1]} dir="back" onClick={() => go(at - 1)} />
            <h2 aria-live="polite" className="text-center font-display text-lg leading-tight text-gold">{cols[at].title.toUpperCase()}</h2>
            <Arrow to={cols[at + 1]} dir="next" onClick={() => go(at + 1)} />
          </div>
          <div aria-hidden className="mt-2 flex justify-center gap-1.5">
            {cols.map((c, i) => <span key={c.title} className={`h-1.5 rounded-full transition-all ${i === at ? "w-6 bg-gold" : "w-1.5 bg-muted"}`} />)}
          </div>
        </div>
      )}
      <div
        ref={strip}
        onScroll={onScroll}
        style={{ height }}
        className="relative flex snap-x snap-mandatory items-start overflow-x-auto overflow-y-hidden overscroll-x-contain [scrollbar-width:none] lg:!h-auto lg:snap-none lg:gap-3 lg:px-4 [&::-webkit-scrollbar]:hidden"
      >
        {cols.map((c, i) => (
          <div key={c.title} inert={!big && i !== at} className={`w-full shrink-0 snap-start snap-always p-4 pt-3 lg:w-auto lg:min-w-0 lg:shrink lg:overflow-hidden lg:rounded-2xl lg:p-0 ${TONE[c.tone].body} ${c.kind === "races" && c.wide ? "lg:flex-[2]" : "lg:flex-1"} ${last === 0 ? "lg:mx-auto lg:max-w-md" : ""}`}>
            <h2 className={`hidden py-2 text-center font-display text-sm italic lg:block ${TONE[c.tone].head}`}>{c.title.toUpperCase()}</h2>
            <div className="lg:p-2"><ColumnBody col={c} past={past} racers={racers} onContest={onContest} /></div>
          </div>
        ))}
      </div>
    </section>
  );
}

function Arrow({ to, dir, onClick }: { to?: Column; dir: "back" | "next"; onClick: () => void }) {
  if (!to) return <span />;
  const arrow = <span aria-hidden className="text-lg leading-none">{dir === "back" ? "‹" : "›"}</span>;
  return (
    <button type="button" aria-label={`Go to ${to.title}`} onClick={onClick} className="flex h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border-2 border-cyan text-sm font-extrabold text-cyan">
      {dir === "back" && arrow}{to.short}{dir === "next" && arrow}
    </button>
  );
}

/** Everyone's time that year, quickest first. */
export function PastTimes({ racers, onContest }: { racers: PastRacerView[]; onContest: Contest }) {
  const timed = racers.filter((r) => r.trial).sort((a, b) => a.trial!.ms - b.trial!.ms);
  const rank = (ms: number) => timed.findIndex((r) => r.trial!.ms === ms) + 1;
  return (
    <ol className="gap-x-4 sm:columns-2 lg:columns-3">
      {timed.map((r) => (
        <li key={r.id} className="break-inside-avoid">
          <Row target={{ id: `${r.id}:time`, about: `Time trial: ${r.name}, ${r.trial!.text}`, confidence: r.trial!.confidence, source: r.trial!.text.includes("X") ? "X is a digit nobody caught. It counts as a 9." : null }} onContest={onContest} className="text-sm !font-semibold">
            <span className="w-7 shrink-0 text-right font-display text-xs font-normal text-muted">{rank(r.trial!.ms)}</span>
            <span className="min-w-0 flex-1 truncate">{r.name}</span>
            <span className="shrink-0 tabular-nums text-muted">{r.trial!.text}</span>
          </Row>
        </li>
      ))}
    </ol>
  );
}
