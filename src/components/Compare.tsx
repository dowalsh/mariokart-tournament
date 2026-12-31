"use client";
import Link from "next/link";
import { Fragment } from "react";
import { useRaces } from "@/lib/client";
import { ordinal } from "@/lib/format";
import { bestResult } from "@/lib/kartIq";
import type { PastRaceRow } from "@/lib/past";
import { racerColor } from "@/lib/racerColors";
import type { RacerRow } from "@/lib/racers";
import { Loading } from "./Btn";
import { analysisHeading, MatchupSheet } from "./MatchupAnalysis";
import { Avatar } from "./ui";

/** The two spots at the top of the Racers list: empty until a racer is tapped, then they pop in. Tapping a filled one empties it. */
export function CompareSpots({ spots, onEmpty }: { spots: (RacerRow | null)[]; onEmpty: (at: number) => void }) {
  const next = spots.indexOf(null); // the one the next tap fills
  return (
    <div role="group" aria-label="Racers to compare" className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2">
      {spots.map((r, i) => (
        <Fragment key={i}>
          {i > 0 && <span aria-hidden className="font-display italic text-pink">VS</span>}
          {r ? (
            <button key={r.id} type="button" aria-label={`Take out ${r.name}`} onClick={() => onEmpty(i)} className="relative flex h-16 min-w-0 animate-pop items-center gap-2 rounded-2xl border-2 border-cyan bg-cardhi px-2.5 text-left motion-reduce:animate-none">
              <Avatar user={r} size={36} />
              <span className="min-w-0 flex-1 break-words pr-2 text-sm font-bold leading-tight line-clamp-2 md:text-[15px]">{r.name}</span>
              <span aria-hidden className="absolute right-2 top-1 text-xs text-muted">✕</span>
            </button>
          ) : (
            <div className={`flex h-16 items-center justify-center rounded-2xl border-2 border-dashed text-sm font-bold ${i === next ? "border-cyan text-cyan" : "border-line2 text-muted"}`}>{i === next ? "Tap a racer" : <span className="sr-only">Empty</span>}</div>
          )}
        </Fragment>
      ))}
    </div>
  );
}

/** Two racers side by side: their records, the races they've shared, then the same analysis a race gets. */
export function Compare({ racers, onClose }: { racers: RacerRow[]; onClose: () => void }) {
  const race = { label: "Compare", racers };
  const grid = { gridTemplateColumns: `84px repeat(${racers.length}, minmax(0, 1fr))` };
  const best = (r: RacerRow) => { const b = bestResult(r.results); return b ? `${ordinal(b.place)} ’${String(b.year).slice(2)}` : "–"; };
  const years = (r: RacerRow, kind: string) => r.badges.flatMap((b) => (b.kind === kind && "years" in b ? b.years : [])).length;
  const rows: [string, (r: RacerRow) => React.ReactNode][] = [
    ["Kart IQ", (r) => r.kartIq ?? "–"],
    ["Titles", (r) => years(r, "champion")],
    ["Finals", (r) => years(r, "finalist")],
    ["Best finish", best],
    ["Tournaments", (r) => r.appearances],
  ];
  return (
    <MatchupSheet race={race} racers={racers} onClose={onClose}>
      <h3 className={analysisHeading}>SIDE BY SIDE</h3>
      <dl className="mb-6">
        {rows.map(([name, value]) => (
          <div key={name} className="grid items-baseline border-b border-line py-1.5 last:border-0" style={grid}>
            <dt className="text-xs font-bold text-muted">{name}</dt>
            {racers.map((r) => <dd key={r.id} className="text-center font-display text-lg" style={{ color: racerColor(race, r.id) }}><span className="sr-only">{r.name}: </span>{value(r)}</dd>)}
          </div>
        ))}
      </dl>
      <Together racers={racers} />
    </MatchupSheet>
  );
}

const place = (f: PastRaceRow["finishes"][number]) => (f.place ? ordinal(f.place) : f.through === null ? "?" : f.through ? "through" : "out");

function Together({ racers }: { racers: RacerRow[] }) {
  const { data: races } = useRaces(racers.map((r) => r.id));
  const race = { racers };
  return (
    <div className="mb-6">
      <h3 className={analysisHeading}>RACES TOGETHER{races && races.length > 0 && ` (${races.length})`}</h3>
      {!races ? <Loading /> : !races.length ? <p className="text-sm text-muted">They&apos;ve never been in the same race, as far as we know.</p> : (
        <ul className="flex flex-col gap-1.5">
          {races.map((x) => (
            <li key={x.id}>
              <Link href={`/past?year=${x.year}`} className="flex items-center gap-2 rounded-xl bg-card px-3 py-2 text-sm">
                <span className="min-w-0 flex-1 font-bold">{x.year} {x.label}</span>
                {racers.flatMap((r) => { const f = x.finishes.find((y) => y.racerId === r.id); return f ? [<span key={r.id} className="min-w-[42px] rounded-md px-1.5 py-0.5 text-center font-display text-[13px] text-bg" style={{ background: racerColor(race, r.id) }}><span className="sr-only">{r.name} </span>{place(f)}</span>] : []; })}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** On a profile in post-season: every race they've been in, year by year. */
export function EveryRace({ racerId }: { racerId: string }) {
  const { data: races } = useRaces([racerId]);
  if (!races) return <Loading />;
  const years = [...new Set(races.map((r) => r.year))];
  if (!years.length) return null;
  return (
    <section>
      <h2 className="label mb-2">EVERY RACE ({races.length})</h2>
      <div className="flex flex-col gap-2">
        {years.map((y) => (
          <Link key={y} href={`/past?year=${y}`} className="flex items-start gap-3 rounded-xl border border-line bg-card px-3 py-2.5">
            <span className="w-11 shrink-0 font-display text-gold">{y}</span>
            <span className="flex flex-wrap gap-1.5 text-xs font-bold">
              {races.filter((r) => r.year === y).map((r) => <span key={r.id} className="whitespace-nowrap rounded-md bg-line px-2 py-1"><span className="text-muted">{r.label}</span> {place(r.finishes.find((f) => f.racerId === racerId)!)}</span>)}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}
