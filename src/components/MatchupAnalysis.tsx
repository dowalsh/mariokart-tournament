"use client";
import { Fragment, useState } from "react";
import { usePastFacts, useRacers } from "@/lib/client";
import { ordinal } from "@/lib/format";
import { iqLines, spread } from "@/lib/iqLines";
import { racerColor } from "@/lib/racerColors";
import type { PastFact } from "@/lib/pastFacts";
import type { RacerRow } from "@/lib/racers";
import { Btn, Loading } from "./Btn";
import { Avatar, Empty, Sheet } from "./ui";

type Race = { label: string; racers: { id: string }[] };
/** Whoever is in the race, by racer id. Someone who was never put on the racers list has another id, and so nothing on record. */
type Person = { id: string; name: string; photo: string | null };

/** Race names are yellow on pink. Anything that's analysis is luminous green. */
const GREEN = "text-go [text-shadow:0_0_14px_rgb(61_255_160/0.55)]";
export const analysisHeading = `mb-2 text-xs font-extrabold tracking-[0.14em] ${GREEN}`;

/**
 * For any race, this year's or an old one: how its racers have got on against each other, where they finished each
 * year, and their Kart IQ over time. Always everything on record, so an old race shows what came after it too.
 */
export function MatchupAnalysis({ race, racers, className = "" }: { race: Race; racers: Person[]; className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn type="button" className={`flex h-8 shrink-0 items-center gap-1 px-2 text-xs font-bold text-go ${className}`} onClick={() => setOpen(true)}>🔎 Matchup Analysis</Btn>
      {open && <MatchupSheet race={race} racers={racers} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The analysis itself. `children` go above it. */
export function MatchupSheet({ race, racers, onClose, children }: { race: Race; racers: Person[]; onClose: () => void; children?: React.ReactNode }) {
  const people = race.racers.flatMap((r) => racers.find((p) => p.id === r.id) ?? []);
  return (
    <Sheet
      open
      onClose={onClose}
      title={`${race.label}: Matchup Analysis`}
      head={
        <>
          <h2 className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <span className="hud-title text-2xl">{race.label.toUpperCase()}</span>
            <span className={`font-display text-xl ${GREEN}`}>Matchup Analysis</span>
          </h2>
          {/* Stays in view, so the colours never need a reminder further down. */}
          <ul aria-label="Racer colours" className="mt-2.5 grid auto-cols-fr grid-flow-col gap-1.5">
            {people.map((p) => (
              <li key={p.id} className="truncate rounded-md px-1 py-1 text-center text-xs font-extrabold text-bg" style={{ background: racerColor(race, p.id) }}>{firstName(p, people)}</li>
            ))}
          </ul>
        </>
      }
    >
      {children}
      <Data race={race} people={people} />
    </Sheet>
  );
}

/** "Aisling K." is just "Aisling" where there's little room, unless someone else in the race is too. Nicknames stay whole. */
function firstName(racer: { id: string; name: string }, race: { id: string; name: string }[]) {
  const first = (name: string) => /^(?:T: )?(\S+) \S{1,4}\.$/.exec(name)?.[1] ?? name;
  return race.some((r) => r.id !== racer.id && first(r.name) === first(racer.name)) ? racer.name : first(racer.name);
}

function Data({ race, people }: { race: Race; people: Person[] }) {
  const ids = race.racers.map((r) => r.id);
  const { data: profiles } = useRacers();
  const { data: facts, error } = usePastFacts(ids);
  const matchups = facts?.filter((f) => f.racerIds.length === 2);
  return (
    <>
      <h3 className={analysisHeading}>MATCHUP HISTORY</h3>
      {matchups?.length ? (
        <ul className="flex flex-col gap-1.5">{matchups.map((f) => <Matchup key={f.id} fact={f} race={race} people={people} />)}</ul>
      ) : matchups ? (
        <p className="text-sm text-muted">No races on record where we know which of these racers finished ahead.</p>
      ) : error ? (
        <p className="text-sm text-muted">Couldn&apos;t load the matchups. Try again in a minute.</p>
      ) : <Loading />}
      <div className="mt-6">
        {profiles ? <ByYear race={race} racers={ids.flatMap((id) => profiles.find((p) => p.id === id) ?? [])} /> : <Loading />}
      </div>
    </>
  );
}

function Matchup({ fact, race, people }: { fact: PastFact; race: Race; people: Person[] }) {
  const racer = (id: string) => people.find((r) => r.id === id);
  return (
    <li className="flex items-center gap-3 rounded-xl bg-card px-2.5 py-2 text-sm font-bold leading-snug">
      <span aria-hidden className="flex shrink-0 items-center gap-1.5">
        {fact.racerIds.map((id, k) => (
          <Fragment key={id}>
            {k > 0 && <span className="font-display text-xs text-muted">V</span>}
            <Avatar user={racer(id)} size={36} color={racerColor(race, id)} />
          </Fragment>
        ))}
      </span>
      <span className="min-w-0 flex-1">
        {fact.text.split(/(\{\d\})/).map((part, k) => {
          const id = fact.racerIds[Number(/^\{(\d)\}$/.exec(part)?.[1])];
          return id ? <span key={k} style={{ color: racerColor(race, id) }}>{racer(id)?.name}</span> : part;
        })}
      </span>
      {/* Some facts already say when. */}
      {!/\b20\d\d\b/.test(fact.text) && <span className="max-w-[72px] shrink-0 self-start text-right text-xs leading-5 text-muted">{fact.when}</span>}
    </li>
  );
}

const W = 340, H = 180, TOP = 14, BOTTOM = 14;

/** Finishing places and, under them, Kart IQ on a 0 to 100 scale. Both share one set of years, so each year reads straight down. */
function ByYear({ race, racers }: { race: Race; racers: RacerRow[] }) {
  const { axis, lines } = iqLines(racers);
  if (!lines.length) return <Empty>Nobody here has raced before.</Empty>;
  const all = racers.find((r) => r.results.length)!.results; // everyone with a past has every year, newest first
  // "Now" is only there if an admin has set someone's Kart IQ since the last tournament.
  const cols: (number | null)[] = [...all.slice(0, 6).map((r) => r.year).reverse(), ...(axis.includes(null) ? [null] : [])];
  const x = (year: number | null) => ((cols.indexOf(year) + 0.5) / cols.length) * W;
  const y = (iq: number) => TOP + (1 - iq / 100) * (H - TOP - BOTTOM);
  const shown = lines.map((l) => ({ ...l, points: l.points.filter((p) => cols.includes(p.year)) }));
  const ends = shown.map((l) => l.points[l.points.length - 1]);
  const labels = spread(ends.map((p) => y(p.kartIq)), 14, TOP, H - BOTTOM);
  const grid = { gridTemplateColumns: `repeat(${cols.length}, minmax(0, 1fr))` };
  const years = (
    <div className="grid text-center text-sm font-extrabold" style={grid}>
      {cols.map((c) => <span key={c ?? "now"}>{c ? `’${String(c).slice(2)}` : "Now"}</span>)}
    </div>
  );
  return (
    <>
      <h3 className={analysisHeading}>FINISHING PLACES</h3>
      {years}
      <ol className="mt-1 grid" style={grid}>
        {cols.map((year) => {
          const placed = racers
            .flatMap((r) => { const place = r.results.find((p) => p.year === year)?.place; return place ? [{ r, place }] : []; })
            .sort((a, b) => a.place - b.place);
          return (
            <li key={year ?? "now"} className="flex min-w-0 flex-col gap-1 px-0.5">
              {year && <span className="text-center text-[10px] leading-none text-muted">of {all.find((r) => r.year === year)?.racers}</span>}
              {placed.map(({ r, place }) => (
                <span key={r.id} className="rounded-md py-1 text-center font-display text-[15px] leading-tight text-bg" style={{ background: racerColor(race, r.id) }}>
                  <span className="sr-only">{r.name} </span>{ordinal(place)}
                </span>
              ))}
            </li>
          );
        })}
      </ol>
      <h3 className={`${analysisHeading} mt-6`}>KART IQ OVER TIME</h3>
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Kart IQ over time. ${lines.map((l) => `${racers.find((r) => r.id === l.id)!.name}: ${l.points.map((p) => `${p.year ?? "now"} ${Math.round(p.kartIq)}`).join(", ")}`).join(". ")}`}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1="0" x2={W} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth="1" />
            <text x="0" y={y(v) - 3} className="fill-muted text-[10px]">{v}</text>
          </g>
        ))}
        {shown.map((l, i) => {
          const color = racerColor(race, l.id);
          return (
            <g key={l.id} stroke={color}>
              {l.points.slice(1).map((p, k) => (
                <line key={k} x1={x(l.points[k].year)} y1={y(l.points[k].kartIq)} x2={x(p.year)} y2={y(p.kartIq)} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={p.raced ? undefined : "2 6"} />
              ))}
              {l.points.map((p, k) => <circle key={k} cx={x(p.year)} cy={y(p.kartIq)} r="4.5" strokeWidth="2" fill={p.raced || p.year === null ? color : "#14143A"} />)}
              <text x={x(ends[i].year) + 9} y={labels[i] + 5} stroke="none" fill={color} className="font-display text-[13px]">{Math.round(ends[i].kartIq)}</text>
            </g>
          );
        })}
      </svg>
      {years}
    </>
  );
}
