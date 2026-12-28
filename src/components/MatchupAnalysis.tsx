"use client";
import { useState } from "react";
import { usePastFacts, useRacers } from "@/lib/client";
import { iqLines } from "@/lib/iqLines";
import type { PastFact } from "@/lib/pastFacts";
import type { RacerRow } from "@/lib/racers";
import type { PublicState } from "@/lib/state";
import { Btn, Loading } from "./Btn";
import { Avatar, Empty, Sheet } from "./ui";

/** One colour per racer in a race (4 at most), told apart by colour-blind viewers too. */
const COLORS = ["#3DE0FF", "#FF3D8B", "#A98BFF", "#FF9A55"];
const W = 335, H = 210, LEFT = 30, RIGHT = 20, TOP = 12, BOTTOM = 26;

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
  const matchups = facts?.filter((f) => f.racerIds.length === 2);
  return (
    <>
      <h3 className="label mb-2">KART IQ OVER TIME</h3>
      {profiles ? <IqGraph racers={ids.flatMap((id) => profiles.find((p) => p.id === id) ?? [])} /> : <Loading />}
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

/** The whole race on one 0 to 100 scale. */
function IqGraph({ racers }: { racers: RacerRow[] }) {
  const { axis, lines } = iqLines(racers);
  const color = (id: string) => COLORS[racers.findIndex((r) => r.id === id) % COLORS.length];
  // Years sit where they fall in time. "Now" goes one step after the latest.
  const first = axis[0] ?? 0;
  const at = (year: number | null) => year ?? (axis[axis.length - 2] ?? 0) + 1;
  const span = at(axis[axis.length - 1] ?? null) - first;
  const x = (year: number | null) => LEFT + 14 + (span ? (at(year) - first) / span : 1) * (W - LEFT - RIGHT - 14);
  const y = (iq: number) => TOP + (1 - iq / 100) * (H - TOP - BOTTOM);
  const missed = lines.some((l) => l.points.some((p) => !p.raced && p.year !== null));
  if (!lines.length) return <Empty>Nobody here has raced before.</Empty>;
  return (
    <figure className="rounded-2xl border border-line bg-card px-2 py-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`Kart IQ over time. ${lines.map((l) => `${racers.find((r) => r.id === l.id)!.name}: ${l.points.map((p) => `${p.year ?? "now"} ${Math.round(p.kartIq)}`).join(", ")}`).join(". ")}`}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - 4} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth="1" />
            <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">{v}</text>
          </g>
        ))}
        {axis.map((year) => <text key={year ?? "now"} x={x(year)} y={H - 6} textAnchor="middle" className="fill-muted text-[11px] font-bold">{year ?? "Now"}</text>)}
        {lines.map((l) => (
          <g key={l.id} stroke={color(l.id)}>
            {l.points.slice(1).map((p, k) => (
              <line key={k} x1={x(l.points[k].year)} y1={y(l.points[k].kartIq)} x2={x(p.year)} y2={y(p.kartIq)} strokeWidth="2.5" strokeLinecap="round" strokeDasharray={p.raced ? undefined : "2 6"} />
            ))}
            {l.points.map((p, k) => <circle key={k} cx={x(p.year)} cy={y(p.kartIq)} r="4.5" strokeWidth="2" fill={p.raced || p.year === null ? color(l.id) : "#17173A"} />)}
          </g>
        ))}
      </svg>
      <figcaption className="px-2 pt-2 text-sm">
        <span className="grid grid-cols-2 gap-x-2 gap-y-1.5">
          {racers.map((r) => (
            <span key={r.id} className="flex min-w-0 items-center gap-1.5 text-[13px] font-bold">
              <span aria-hidden className="h-3 w-3 shrink-0 rounded-full" style={{ background: r.history.length ? color(r.id) : "#2C2C66" }} />
              <span className="truncate">{r.name}</span>
              <span className="shrink-0 font-display text-cyan">{r.kartIq ?? "New"}</span>
            </span>
          ))}
        </span>
        {missed && <span className="mt-2 block text-xs text-muted">Hollow dot: didn&apos;t race that year.</span>}
      </figcaption>
    </figure>
  );
}
