import type { ReactNode } from "react";
import { BadgeIcon, KartIqDial, LevelIcon } from "@/components/Icons";
import { KartIqChart } from "@/components/KartIqChart";
import { BADGE_NAME } from "@/components/RacerProfile";
import { Avatar, OffGrid } from "@/components/ui";
import { mk, ordinal } from "@/lib/format";
import type { RacerRow } from "@/lib/racers";

const label = "text-[13px] font-extrabold tracking-[0.12em] text-cyan";

/** One racer's profile, big enough to read from the sofa. */
export function TvSpotlight({ racer, scan }: { racer: RacerRow; scan: ReactNode }) {
  const last = racer.results[0];
  return (
    <main className="grid min-h-0 flex-1 grid-cols-[330px_minmax(0,1fr)_minmax(0,1fr)] gap-6 px-9 py-3">
      <section className="flex min-h-0 min-w-0 flex-col gap-3">
        <h1 className="font-display text-[40px] italic leading-none text-gold [text-shadow:4px_4px_0_#FF3D8B]">RACER<br />SPOTLIGHT!</h1>
        <Avatar user={racer} size={270} />
        <div className="min-w-0">
          <div className={`line-clamp-2 break-words font-extrabold leading-tight ${racer.name.length > 16 ? "text-[26px]" : "text-4xl"}`}>{racer.name}</div>
          <p className="mt-1 flex items-center gap-2 text-xl font-bold text-muted"><LevelIcon level={racer.level} /> {racer.level}</p>
        </div>
      </section>

      <section className="flex min-h-0 min-w-0 flex-col gap-3">
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-2xl border-2 border-line bg-card px-4 py-2">
            <div className={label}>KART IQ</div>
            <KartIqDial value={racer.kartIq} size={94} className="mt-1" />
          </div>
          <div className="rounded-2xl border-2 border-line bg-card px-4 py-2">
            <div className={label}>{last ? mk(last.year) : "LAST YEAR"}</div>
            {racer.lastYear ? (
              <div className="flex items-baseline gap-2 whitespace-nowrap">
                <span className="font-display text-5xl leading-[1.5]">{ordinal(racer.lastYear)}</span>
                {last?.racers && <span className="text-lg text-muted">of {last.racers}</span>}
              </div>
            ) : <OffGrid className="mt-4 block text-3xl font-semibold" />}
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden rounded-2xl border-2 border-line bg-card px-4 py-2.5">
          <h2 className={label}>PAST RESULTS</h2>
          {racer.results.some((r) => r.place) ? racer.results.slice(0, 7).map((r) => (
            <div key={r.year} className={`flex items-baseline gap-6 border-b border-line last:border-0 ${racer.results.length > 5 ? "py-1.5 text-2xl" : "py-2.5 text-3xl"}`}>
              <span className="w-20 text-muted">{r.year}</span>
              {r.place ? <span><b className={r.place === 1 ? "text-gold" : ""}>{ordinal(r.place)}</b>{r.racers && <span className="ml-3 text-lg text-muted">of {r.racers}</span>}</span> : <OffGrid />}
            </div>
          )) : <p className="mt-3 text-2xl font-bold text-muted">First tournament. No results yet.</p>}
        </div>
      </section>

      <section className="flex min-h-0 min-w-0 flex-col gap-3">
        {racer.badges.length > 0 && (
          <div className="flex justify-around gap-1 rounded-2xl border-2 border-line bg-card px-2 py-2.5">
            {racer.badges.slice(0, 5).map((b) => (
              <div key={b.kind} className="flex min-w-0 flex-col items-center gap-1 text-center text-[15px] font-bold leading-tight">
                <BadgeIcon kind={b.kind} size={44} />
                <span>{BADGE_NAME[b.kind]}{"years" in b && b.years.length > 1 && <span className="text-gold"> ×{b.years.length}</span>}</span>
              </div>
            ))}
          </div>
        )}
        {racer.history.length > 0 && (
          <div>
            <h2 className={`${label} mb-1`}>KART IQ OVER TIME</h2>
            <KartIqChart points={racer.history} />
          </div>
        )}
        {racer.history.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-2xl bg-pink p-4 text-center font-display text-5xl italic leading-tight text-bg">NEW CHALLENGER!</div>
        )}
        <div className="mt-auto">{scan}</div>
      </section>
    </main>
  );
}
