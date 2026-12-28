"use client";
import { useState } from "react";
import { usePastFacts, useRacers } from "@/lib/client";
import { ordinal } from "@/lib/format";
import { iqLines, spread } from "@/lib/iqLines";
import type { PastFact } from "@/lib/pastFacts";
import type { RacerRow } from "@/lib/racers";
import type { PublicState } from "@/lib/state";
import { Btn, Loading } from "./Btn";
import { Avatar, Empty, Sheet } from "./ui";

/** One colour per racer in a race (4 at most), told apart by colour-blind viewers too. */
const COLORS = ["#3DE0FF", "#FF3D8B", "#A98BFF", "#FF9A55"];
const colorOf = (racers: RacerRow[], id: string) => COLORS[racers.findIndex((r) => r.id === id) % COLORS.length];
const W = 335, H = 200, LEFT = 28, RIGHT = 146, TOP = 12, BOTTOM = 24;

/** Under a heat's racers: everyone's Kart IQ over time, and how they've got on against each other before. */
export function MatchupAnalysis({ heat, board }: { heat: PublicState["heats"][number]; board: PublicState }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn type="button" className="flex h-8 shrink-0 items-center gap-1.5 rounded-lg border-2 border-cyan px-2.5 text-[13px] font-extrabold text-cyan" onClick={() => setOpen(true)}>🔎 Matchup Analysis</Btn>
      {open && (
        <Sheet open onClose={() => setOpen(false)} title={`${heat.label}: Matchup Analysis`}>
          <Data heat={heat} board={board} />
        </Sheet>
      )}
    </>
  );
}

function Data({ heat, board }: { heat: PublicState["heats"][number]; board: PublicState }) {
  const ids = heat.racers.map((r) => r.id);
  const { data: profiles } = useRacers();
  const { data: facts, error } = usePastFacts(ids);
  const racers = ids.flatMap((id) => profiles?.find((p) => p.id === id) ?? []);
  const matchups = facts?.filter((f) => f.racerIds.length === 2);
  return (
    <>
      {racers.some((r) => r.history.length) && (
        <>
          <h3 className="label mb-2">FINISHING PLACES</h3>
          <Places racers={racers} />
        </>
      )}
      <h3 className="label mb-2 mt-6">KART IQ OVER TIME</h3>
      {profiles ? <IqGraph racers={racers} /> : <Loading />}
      <h3 className="label mb-2 mt-6">MATCHUP HISTORY</h3>
      {matchups?.length ? (
        <ul className="flex flex-col gap-2">{matchups.map((f) => <Matchup key={f.id} fact={f} board={board} />)}</ul>
      ) : matchups ? (
        <Empty>Nothing on record between these racers.</Empty>
      ) : error ? (
        <Empty>Couldn&apos;t load the matchups. Try again in a minute.</Empty>
      ) : <Loading />}
    </>
  );
}

function Matchup({ fact, board }: { fact: PastFact; board: PublicState }) {
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  return (
    <li className="flex items-center gap-3 rounded-xl bg-card p-2.5">
      <span className="flex shrink-0 gap-1">{fact.racerIds.map((id) => <Avatar key={id} user={racer(id)} size={30} />)}</span>
      <span className="min-w-0">
        <span className="block text-[11px] font-extrabold text-cyan">{fact.when}</span>
        <span className="block text-sm font-bold leading-snug">
          {fact.text.split(/(\{\d\})/).map((part, k) => {
            const at = /^\{(\d)\}$/.exec(part);
            return at ? <span key={k} className="text-gold">{racer(fact.racerIds[Number(at[1])])?.name}</span> : part;
          })}
        </span>
      </span>
    </li>
  );
}

/** "Aisling K." is just "Aisling" where there's little room, unless someone else in the race is too. Nicknames stay whole. */
function firstName(racer: RacerRow, racers: RacerRow[]) {
  const first = (r: RacerRow) => /^(?:T: )?(\S+) \S{1,4}\.$/.exec(r.name)?.[1] ?? r.name;
  return racers.some((r) => r.id !== racer.id && first(r) === first(racer)) ? racer.name : first(racer);
}

/** A column for each year, listing who raced in the order they finished. Same colours as the graph below. */
function Places({ racers }: { racers: RacerRow[] }) {
  const years = (racers.find((r) => r.results.length)?.results ?? []).slice(0, 5).reverse(); // everyone with a past has every year
  return (
    <ol className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl border border-line bg-card px-1.5 py-2">
      {years.map(({ year, racers: total }) => {
        const placed = racers
          .flatMap((r) => { const place = r.results.find((x) => x.year === year)?.place; return place ? [{ r, place }] : []; })
          .sort((a, b) => a.place - b.place);
        return (
          <li key={year} className="flex min-w-0 flex-col gap-1">
            <span className="pb-0.5 text-center leading-tight">
              <span className="block text-sm font-extrabold">’{String(year).slice(2)}</span>
              <span className="block text-[10px] text-muted">of {total}</span>
            </span>
            {placed.map(({ r, place }) => (
              <span key={r.id} className="min-w-0 rounded-md border-l-[3px] bg-panel py-1 pl-1 leading-tight" style={{ borderColor: colorOf(racers, r.id) }}>
                <span className={`block font-display text-[15px] ${place === 1 ? "text-gold" : ""}`}>{ordinal(place)}</span>
                <span className="block truncate text-[10px] font-bold tracking-tight">{firstName(r, racers)}</span>
              </span>
            ))}
            {!placed.length && <span className="text-center text-muted">–</span>}
          </li>
        );
      })}
    </ol>
  );
}

/** SVG text can't shorten itself. */
const fit = (name: string) => (name.length > 16 ? `${name.slice(0, 15).trimEnd()}…` : name);

/** The whole race on one 0 to 100 scale, with the names down the right, highest Kart IQ first. */
function IqGraph({ racers }: { racers: RacerRow[] }) {
  const { axis, lines } = iqLines(racers);
  const color = (id: string) => colorOf(racers, id);
  // Years sit where they fall in time. "Now" goes one step after the latest.
  const first = axis[0] ?? 0;
  const at = (year: number | null) => year ?? (axis[axis.length - 2] ?? 0) + 1;
  const span = at(axis[axis.length - 1] ?? null) - first;
  const x = (year: number | null) => LEFT + 10 + (span ? (at(year) - first) / span : 1) * (W - LEFT - RIGHT - 10);
  const y = (iq: number) => TOP + (1 - iq / 100) * (H - TOP - BOTTOM);
  // Newcomers have no line, so they go at the bottom.
  const names = racers.map((r) => ({ r, end: lines.find((l) => l.id === r.id)?.points.slice(-1)[0] })).sort((a, b) => (b.end?.kartIq ?? -1) - (a.end?.kartIq ?? -1));
  const labels = spread(names.map(({ end }) => (end ? y(end.kartIq) : H - BOTTOM)), 21, TOP, H - BOTTOM);
  const missed = lines.some((l) => l.points.some((p) => !p.raced && p.year !== null));
  if (!lines.length) return <Empty>Nobody here has raced before.</Empty>;
  return (
    <figure className="rounded-2xl border border-line bg-card px-2 py-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Kart IQ over time. ${lines.map((l) => `${racers.find((r) => r.id === l.id)!.name}: ${l.points.map((p) => `${p.year ?? "now"} ${Math.round(p.kartIq)}`).join(", ")}`).join(". ")}`}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT + 6} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth="1" />
            <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">{v}</text>
          </g>
        ))}
        {axis.map((year) => <text key={year ?? "now"} x={x(year)} y={H - 6} textAnchor="middle" className="fill-muted text-[11px] font-bold">{year ? `’${String(year).slice(2)}` : "Now"}</text>)}
        {lines.map((l) => (
          <g key={l.id} stroke={color(l.id)}>
            {l.points.slice(1).map((p, k) => (
              <line key={k} x1={x(l.points[k].year)} y1={y(l.points[k].kartIq)} x2={x(p.year)} y2={y(p.kartIq)} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={p.raced ? undefined : "2 6"} />
            ))}
            {l.points.map((p, k) => <circle key={k} cx={x(p.year)} cy={y(p.kartIq)} r="4.5" strokeWidth="2" fill={p.raced || p.year === null ? color(l.id) : "#17173A"} />)}
          </g>
        ))}
        {names.map(({ r, end }, i) => (
          <g key={r.id}>
            {end && <line x1={x(end.year) + 7} y1={y(end.kartIq)} x2={W - RIGHT + 16} y2={labels[i]} stroke={color(r.id)} strokeWidth="1.5" />}
            <text x={W - RIGHT + 20} y={labels[i] + 4.5} className={`text-[12.5px] font-extrabold ${end ? "fill-ink" : "fill-muted"}`}>
              <tspan className="font-display">{r.kartIq ?? "New"}</tspan>
              <tspan dx="5">{fit(r.name)}</tspan>
            </text>
          </g>
        ))}
      </svg>
      {missed && <figcaption className="px-2 pt-2 text-xs text-muted">Hollow dot: didn&apos;t race that year.</figcaption>}
    </figure>
  );
}
