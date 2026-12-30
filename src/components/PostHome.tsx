"use client";
import Link from "next/link";
import { useRacers, useYears } from "@/lib/client";
import { euro } from "@/lib/format";
import { Loading } from "./Btn";
import { Avatar, Empty } from "./ui";

/** The front page between tournaments: the way into past results and racers, and what it has all raised. */
export function PostHome() {
  const { data: years, error } = useYears();
  const { data: racers } = useRacers();
  if (!years) return error ? <div className="p-4"><Empty>Couldn&apos;t load the tournaments. Try again in a minute.</Empty></div> : <Loading />;
  const raced = racers?.filter((r) => r.appearances) ?? [];
  const faces = raced.filter((r) => r.photo).sort((a, b) => (b.kartIqExact ?? 0) - (a.kartIqExact ?? 0)).slice(0, 7);
  const known = years.filter((y) => y.raisedCents !== null);
  const span = years.length > 1 ? `${years[years.length - 1].year} to ${years[0].year}` : years[0]?.year;
  return (
    <div className="flex flex-col gap-4 px-4 pt-6">
      <div className="pb-1 text-center">
        <h1 className="hud-title text-4xl leading-tight">MARIO KART TOURNAMENT</h1>
        <p className="mt-2 text-sm font-bold text-muted">{years.length} tournaments{raced.length > 0 && ` · ${raced.length} racers`} · {span}</p>
      </div>

      <section className="rounded-2xl border border-line bg-card p-4">
        <Go href="/past" title="View past results" sub="Every bracket, place and time trial" />
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {years.map((y) => (
            <li key={y.year}>
              <Link href={`/past?year=${y.year}`} className="flex h-full flex-col rounded-xl bg-panel px-3 py-2 active:scale-[0.98]">
                <span className="font-display text-lg text-gold">{y.year}</span>
                <span className="truncate text-sm font-bold">{y.champion && <><span aria-hidden>🏆 </span><span className="sr-only">Won by </span>{y.champion}</>}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-card p-4">
        <Go href="/racers" title="View racer profiles" sub="Places, Kart IQ, badges and every race" />
        {faces.length > 0 && <div aria-hidden className="mt-3 flex gap-1.5 overflow-hidden">{faces.map((r) => <Avatar key={r.id} user={r} size={42} />)}</div>}
        <div className="mt-3 border-t border-line pt-3"><Go href="/racers?compare=1" title="Compare racers" sub="Who has the better of who?" small /></div>
      </section>

      {known.length > 0 && (
        <section className="rounded-2xl bg-pink p-4 text-bg">
          <h2 className="text-xs font-extrabold tracking-[0.12em]">{known.length === years.length ? "RAISED FOR CHARITY TO DATE" : `RAISED FOR CHARITY IN ${known.map((y) => y.year).reverse().join(", ")}`}</h2>
          <p className="font-display text-4xl">{euro(known.reduce((s, y) => s + y.raisedCents!, 0), { total: true })}</p>
          {known.length > 1 && (
            <ul className="mt-2 grid grid-cols-3 gap-x-3 gap-y-1 text-sm font-bold">
              {known.map((y) => <li key={y.year} className="flex justify-between gap-1"><span>{y.year}</span><span className="tabular-nums">{euro(y.raisedCents!, { whole: true })}</span></li>)}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

function Go({ href, title, sub, small }: { href: string; title: string; sub: string; small?: boolean }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3">
      <span>
        <span className={`block font-display ${small ? "text-base" : "text-xl"}`}>{title}</span>
        <span className="block text-sm text-muted">{sub}</span>
      </span>
      <span aria-hidden className="text-2xl font-extrabold text-gold">›</span>
    </Link>
  );
}
