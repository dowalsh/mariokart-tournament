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
  const faces = raced.filter((r) => r.photo).sort((a, b) => (b.kartIqExact ?? 0) - (a.kartIqExact ?? 0)).slice(0, 18);
  const known = years.filter((y) => y.raisedCents !== null);
  const span = years.length > 1 ? `${years[years.length - 1].year} to ${years[0].year}` : years[0]?.year;
  // Sized so all three sections fit on a normal phone, with the browser's own bars showing.
  return (
    <div className="flex flex-col gap-2.5 px-4 pt-3 md:grid md:grid-cols-2 md:gap-5">
      <div className="text-center md:col-span-2 md:py-4">
        <h1 className="hud-title whitespace-nowrap text-[min(23px,5.3vw)] md:text-[44px] leading-tight">THE MARIO KART TOURNAMENT</h1>
        <p className="mt-1 text-xs font-bold text-muted md:mt-2 md:text-base">{years.length} tournaments{raced.length > 0 && ` · ${raced.length} racers`} · {span}</p>
      </div>

      {known.length > 0 && (
        <section className="rounded-2xl bg-pink px-4 py-2.5 text-bg md:col-span-2 md:px-6 md:py-5">
          <h2 className="text-[11px] font-extrabold tracking-[0.12em] md:text-sm">RAISED FOR CHARITY TO DATE</h2>
          <div className="flex items-end justify-between gap-3">
            <p className="font-display text-[28px] leading-tight md:text-5xl">{euro(known.reduce((s, y) => s + y.raisedCents!, 0), { whole: true })}</p>
            {known.length > 1 && (
              <ul className="flex gap-2.5 pb-1 text-right text-[11px] md:gap-8 md:text-lg font-bold leading-tight">
                {known.slice(0, 3).map((y) => <li key={y.year}><span className="block">{y.year}</span>{euro(y.raisedCents!, { whole: true })}</li>)}
              </ul>
            )}
          </div>
        </section>
      )}

      <section className="rounded-2xl border border-line bg-card px-4 py-3 md:p-6">
        <Go href="/past" title="View past results" sub="Every bracket, place and time trial" />
        <ul className="mt-2 grid grid-cols-3 gap-1.5 md:mt-4 md:grid-cols-2 md:gap-3 lg:grid-cols-3">
          {years.map((y) => (
            <li key={y.year}>
              <Link href={`/past?year=${y.year}`} className="flex h-full flex-col rounded-xl bg-panel px-2.5 py-1.5 leading-tight hover:bg-cardhi active:scale-[0.98] md:px-4 md:py-3">
                <span className="font-display text-base leading-tight text-gold md:text-xl">{y.year}</span>
                <span className="truncate text-xs font-bold md:mt-1 md:text-sm">{y.champion && <><span aria-hidden>🏆 </span><span className="sr-only">Won by </span>{y.champion}</>}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-2xl border border-line bg-card px-4 py-3 md:p-6">
        <Go href="/racers" title="View racer profiles" sub="Places, Kart IQ, badges and every race" />
        {faces.length > 0 && <div aria-hidden className="mt-2 flex gap-1.5 overflow-hidden md:mt-4 md:flex-wrap md:gap-2">{faces.map((r) => <Avatar key={r.id} user={r} size={36} />)}</div>}
        <Link href="/racers?compare=1" className="mt-2.5 flex items-center justify-between border-t md:mt-5 md:pt-4 md:text-lg border-line pt-2.5 font-display text-base">Compare racers <span aria-hidden className="font-sans text-xl font-extrabold leading-none text-gold">›</span></Link>
      </section>
    </div>
  );
}

function Go({ href, title, sub }: { href: string; title: string; sub: string }) {
  return (
    <Link href={href} className="flex items-center justify-between gap-3">
      <span>
        <span className="block font-display text-lg leading-tight md:text-2xl">{title}</span>
        <span className="block text-[13px] text-muted md:text-base">{sub}</span>
      </span>
      <span aria-hidden className="text-2xl font-extrabold text-gold">›</span>
    </Link>
  );
}
