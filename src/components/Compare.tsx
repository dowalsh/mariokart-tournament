"use client";
import Link from "next/link";
import { Fragment } from "react";
import { useRaces } from "@/lib/client";
import { ordinal } from "@/lib/format";
import { bestResult } from "@/lib/kartIq";
import type { PastRaceRow } from "@/lib/past";
import { headToHead } from "@/lib/pastFacts";
import { racerColor } from "@/lib/racerColors";
import type { RacerRow } from "@/lib/racers";
import { Btn, Loading } from "./Btn";
import { analysisHeading, MatchupSheet } from "./MatchupAnalysis";
import { toast } from "./Toast";
import { Avatar } from "./ui";

export const COMPARE_MAX = 4;

/** The spots at the top of the Racers list: two empty ones until racers are tapped and pop in, then a + for a third and fourth. Tapping a filled one empties it. */
export function CompareSpots({ spots, onEmpty, onMore }: { spots: (RacerRow | null)[]; onEmpty: (at: number) => void; onMore: () => void }) {
  const next = spots.indexOf(null); // the one the next tap fills
  const more = next < 0 && spots.length < COMPARE_MAX;
  const small = spots.length > 2; // photo over name on a phone, so they stay in one row
  return (
    <div role="group" aria-label="Racers to compare" className={`flex items-center md:gap-2 ${small ? "gap-1.5" : "gap-2"}`}>
      {spots.map((r, i) => (
        <Fragment key={r?.id ?? `empty${i}`}>
          {i === 1 && !small && <span aria-hidden className="font-display italic text-pink">VS</span>}
          {r ? (
            <button type="button" aria-label={`Take out ${r.name}`} onClick={() => onEmpty(i)} className={`relative flex h-16 min-w-0 flex-1 animate-pop items-center rounded-2xl border-2 border-cyan bg-cardhi motion-reduce:animate-none ${small ? "flex-col justify-center gap-1 px-0.5 md:flex-row md:justify-start md:gap-2 md:px-2.5" : "gap-2 px-2 text-left md:px-2.5"}`}>
              <Avatar user={r} size={small ? 28 : more ? 30 : 36} />
              <span className={`min-w-0 font-bold leading-tight md:text-[15px] ${small ? "max-w-full truncate text-[11px] tracking-tight" : "flex-1 break-words text-sm line-clamp-2"}`}>{r.name}</span>
              <span aria-hidden className="absolute right-1.5 top-0.5 text-xs text-muted">✕</span>
            </button>
          ) : (
            <div className={`flex h-16 min-w-0 flex-1 items-center justify-center rounded-2xl border-2 border-dashed text-sm font-bold ${i === next ? "border-cyan text-cyan" : "border-line2 text-muted"}`}>{i === next ? "Tap a racer" : <span className="sr-only">Empty</span>}</div>
          )}
        </Fragment>
      ))}
      {more && <button type="button" aria-label="Find another racer to add" onClick={onMore} className="flex h-16 w-9 shrink-0 animate-pop items-center justify-center rounded-2xl border-2 border-dashed border-line2 text-xl font-bold text-muted motion-reduce:animate-none md:w-14">+</button>}
    </div>
  );
}

/** Two to four racers side by side: their records, the races they've shared, then the same analysis a race gets. */
export function Compare({ racers, path, onClose }: { racers: RacerRow[]; path: string; onClose: () => void }) {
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
  // The phone's own share menu where there is one, otherwise the link is copied.
  const share = async () => {
    const url = window.location.origin + path;
    try {
      if (navigator.share) await navigator.share({ text: racers.map((r) => r.name).join(" v "), url });
      else {
        await navigator.clipboard.writeText(url);
        toast.ok("Link copied");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.err(`Couldn't share it. The link is ${url}`); // AbortError: they closed the menu
    }
  };
  return (
    <MatchupSheet race={race} racers={racers} onClose={onClose}>
      <Btn className="btn-go mb-5 w-full" onClick={share}>Share this matchup</Btn>
      <Score racers={racers} />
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

/** How many times each has finished ahead of the other: one big score for two racers, a row for each pair with more. */
function Score({ racers }: { racers: RacerRow[] }) {
  const { data: races } = useRaces(racers.map((r) => r.id));
  const race = { racers };
  const big = racers.length === 2;
  const pairs = racers.flatMap((a, i) => racers.slice(i + 1).map((b) => ({ a, b, score: headToHead(races ?? [], a.id, b.id) }))).filter((p) => p.score.a + p.score.b + p.score.unknown > 0);
  if (!pairs.length) return null; // Races together says so
  return (
    <div className="mb-6">
      <h3 className={analysisHeading}>HEAD TO HEAD</h3>
      <ul className="flex flex-col gap-1.5">
        {pairs.map(({ a, b, score }) => (
          <li key={`${a.id}:${b.id}`} className={`rounded-xl bg-card px-3 ${big ? "py-3" : "py-2"}`}>
            <div className={`grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 font-bold leading-tight ${big ? "text-base" : "text-sm"}`}>
              <span className="break-words text-right" style={{ color: racerColor(race, a.id) }}>{a.name}</span>
              <span className={`whitespace-nowrap font-display ${big ? "text-4xl" : "text-xl"}`}>
                <span style={{ color: racerColor(race, a.id) }}>{score.a}</span><span className="text-muted"> – </span><span style={{ color: racerColor(race, b.id) }}>{score.b}</span>
              </span>
              <span className="break-words" style={{ color: racerColor(race, b.id) }}>{b.name}</span>
            </div>
            {score.unknown > 0 && <p className="mt-1 text-center text-xs text-muted">Plus {score.unknown} where we don&apos;t know who was ahead</p>}
          </li>
        ))}
      </ul>
      <p className="mt-1.5 text-xs text-muted">Races where each finished ahead of the other.</p>
    </div>
  );
}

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
