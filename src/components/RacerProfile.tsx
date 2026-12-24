"use client";
import { useState } from "react";
import type { Badge } from "@/lib/kartIq";
import type { RacerRow } from "@/lib/racers";
import { ordinal } from "@/lib/format";
import { Btn } from "./Btn";
import { BadgeIcon, LevelIcon } from "./Icons";
import { KartIqChart } from "./KartIqChart";
import { useBoard } from "@/lib/client";
import { racedThisYear, RacerProgress } from "./RacerProgress";
import { Empty, OffGrid, Sheet } from "./ui";

export const BADGE_NAME: Record<Badge["kind"], string> = {
  crown: "Crown", champion: "Champion", finalist: "Finalist", improved: "Most Improved", unimproved: "Most Unimproved",
};

function badgeText(b: Badge): string {
  switch (b.kind) {
    case "crown": return "Reigning champ. Won last year's MK Tournament.";
    case "champion": return `${b.years.length} MK Tournament ${b.years.length === 1 ? "Win" : "Wins"} (${b.years.join(", ")})`;
    case "finalist": return b.years.length === 1 ? "Made the final once." : `Made the final ${b.years.length} times.`;
    case "improved": return "Biggest jump in Kart IQ in last year's tournament.";
    case "unimproved": return "Biggest drop in Kart IQ in last year's tournament.";
  }
}

/** If they're not racing this year, "Experience: Veteran" and how many they've done. */
export function Experience({ racer }: { racer: RacerRow }) {
  const { data: board } = useBoard();
  const n = racer.appearances;
  return (
    <div className="mt-1.5 text-sm text-muted">
      {!racer.racing && !racedThisYear(board, racer.id) && <p className="mb-2 w-fit rounded-md border-[1.5px] border-dashed border-muted px-1.5 py-0.5 text-[11px] font-extrabold tracking-[0.06em]">NOT RACING THIS YEAR</p>}
      <p className="flex items-center gap-1.5"><LevelIcon level={racer.level} /> Experience: <b className="text-ink">{racer.level}</b></p>
      {n > 0 && <p className="mt-1 text-[13px]">{n} prior MK {n === 1 ? "appearance" : "appearances"}</p>}
    </div>
  );
}

/** This year so far, Kart IQ, last year, badges and past results. */
export function RacerStats({ racer }: { racer: RacerRow }) {
  const [info, setInfo] = useState<null | "kartIq" | Badge>(null);
  const last = racer.results[0];
  return (
    <div className="flex flex-col gap-5 px-4">
      <RacerProgress racerId={racer.id} />
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" aria-label="What is Kart IQ?" onClick={() => setInfo("kartIq")} className="rounded-2xl border border-line bg-card p-3.5 text-left">
          <span className="label flex items-center gap-1.5">
            KART IQ
            <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-cyan font-serif text-[10px] italic leading-none tracking-normal text-cyan">i</span>
          </span>
          <span className="mt-1 block font-display text-4xl text-cyan">{racer.kartIq ?? "New"}</span>
        </button>
        <div className="rounded-2xl border border-line bg-card p-3.5">
          <span className="label flex h-4 items-center">LAST YEAR</span>
          {racer.lastYear ? (
            <span className="mt-1 flex items-baseline justify-between gap-1">
              <span className="font-display text-4xl">{ordinal(racer.lastYear)}</span>
              {last?.racers && <span className="text-sm text-muted">of {last.racers}</span>}
            </span>
          ) : (
            <OffGrid className="mt-2.5 block text-lg font-semibold" />
          )}
        </div>
      </div>

      {racer.badges.length > 0 && (
        <section>
          <h2 className="label mb-2">BADGES</h2>
          <div className="grid grid-cols-4 gap-2">
            {racer.badges.map((b) => (
              <button key={b.kind} type="button" onClick={() => setInfo(b)} className="relative flex flex-col items-center gap-1.5 rounded-2xl border border-line bg-card px-1 py-3 text-center text-xs leading-tight">
                <BadgeIcon kind={b.kind} />
                {"years" in b && b.years.length > 1 && <span className="absolute right-1.5 top-1 text-[13px] font-extrabold text-gold">×{b.years.length}</span>}
                {BADGE_NAME[b.kind]}
              </button>
            ))}
          </div>
        </section>
      )}

      <section>
        <h2 className="label mb-2">PAST RESULTS</h2>
        {racer.results.length === 0 ? (
          <Empty>First tournament. No results yet.</Empty>
        ) : (
          <ul className="rounded-2xl border border-line bg-card px-3.5 py-1">
            {racer.results.map((r) => (
              <li key={r.year} className="flex gap-4 border-b border-line py-2.5 text-[15px] last:border-0">
                <span className="w-11 text-muted">{r.year}</span>
                {r.place ? (
                  <span>
                    <b className={r.place === 1 ? "text-gold" : ""}>{ordinal(r.place)}</b>
                    {r.racers && <span className="ml-2.5 text-muted">of {r.racers}</span>}
                  </span>
                ) : (
                  <OffGrid />
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {racer.history.length > 0 && (
        <section>
          <h2 className="label mb-2">KART IQ OVER TIME</h2>
          <KartIqChart points={racer.history} />
        </section>
      )}

      <Sheet open={!!info} onClose={() => setInfo(null)} title={info === "kartIq" ? "KART IQ" : info ? BADGE_NAME[info.kind].toUpperCase() : undefined} back={false}>
        {info && info !== "kartIq" && <BadgeIcon kind={info.kind} size={56} />}
        <p className="my-4 text-[15px] leading-relaxed">
          {info === "kartIq"
            ? "A Karting Performance Indicator (KPI) tracked by our analyst team, based on past tournaments participated in. More recent years are weighted higher."
            : info && badgeText(info)}
        </p>
        <Btn className="btn-gold w-full" onClick={() => setInfo(null)}>Got it</Btn>
      </Sheet>
    </div>
  );
}
