"use client";
import Link from "next/link";
import { useState } from "react";
import { bestResult, type Badge } from "@/lib/kartIq";
import type { RacerRow } from "@/lib/racers";
import { mk, ordinal } from "@/lib/format";
import { Btn } from "./Btn";
import { BadgeIcon, KartIqDial, LevelIcon } from "./Icons";
import { EveryRace } from "./Compare";
import { usePostSeason } from "./Mode";
import { KartIqPopup } from "./KartIqTip";
import { KartIqChart } from "./KartIqChart";
import { useBoard } from "@/lib/client";
import { racedThisYear, RacerProgress } from "./RacerProgress";
import { Empty, OffGrid, Sheet } from "./ui";

export const BADGE_NAME: Record<Badge["kind"], string> = {
  crown: "Crown", champion: "Champion", finalist: "Finalist", improved: "Most Improved", unimproved: "Most Unimproved",
};

function badgeText(b: Badge, latest: string): string {
  switch (b.kind) {
    case "crown": return `Reigning champ. Won ${latest}.`;
    case "champion": return `${b.years.length} MK Tournament ${b.years.length === 1 ? "Win" : "Wins"} (${b.years.join(", ")})`;
    case "finalist": return b.years.length === 1 ? "Made the final once." : `Made the final ${b.years.length} times.`;
    case "improved": return `Biggest jump in Kart IQ at ${latest}.`;
    case "unimproved": return `Biggest drop in Kart IQ at ${latest}.`;
  }
}

/** If they're not racing this year (or, pre-event, aren't in yet), "Experience: Veteran" and how many they've done. */
export function Experience({ racer }: { racer: RacerRow }) {
  const { data: board } = useBoard();
  const n = racer.appearances;
  const post = usePostSeason();
  return (
    <div className="mt-1.5 text-sm text-muted">
      {!post && !racer.racing && !racedThisYear(board, racer.id) && <p className="mb-2 w-fit rounded-md border-[1.5px] border-dashed border-muted px-1.5 py-0.5 text-[11px] font-extrabold tracking-[0.06em]">{board?.event.status === "PRE_EVENT" && !racer.userId ? "NOT IN YET" : "NOT RACING THIS YEAR"}</p>}
      <p className="flex items-center gap-1.5"><LevelIcon level={racer.level} /> Experience: <b className="text-ink">{racer.level}</b></p>
      {n > 0 && <p className="mt-1 text-[13px]">{post ? `${n} ${n === 1 ? "tournament" : "tournaments"}` : `${n} prior MK ${n === 1 ? "appearance" : "appearances"}`}</p>}
    </div>
  );
}

/** This year so far, Kart IQ, last year, badges and past results. */
export function RacerStats({ racer }: { racer: RacerRow }) {
  const [info, setInfo] = useState<null | "kartIq" | Badge>(null);
  const last = racer.results[0];
  const post = usePostSeason();
  const best = bestResult(racer.results);
  // Between tournaments, their best ever takes the place of the latest one.
  const card = post ? best && { place: best.place, note: String(best.year) } : racer.lastYear ? { place: racer.lastYear, note: last?.racers ? `of ${last.racers}` : "" } : null;
  return (
    <div className={`flex flex-col gap-5 px-4 ${post ? "md:grid md:grid-cols-2 md:items-start" : ""}`}>
      {!post && <RacerProgress racerId={racer.id} />}
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" aria-label="What is Kart IQ?" onClick={() => setInfo("kartIq")} className="rounded-2xl border border-line bg-card p-3.5 text-left">
          <span className="label flex items-center gap-1.5">
            KART IQ
            <span aria-hidden className="flex h-4 w-4 items-center justify-center rounded-full border-[1.5px] border-cyan font-serif text-[10px] italic leading-none tracking-normal text-cyan">i</span>
          </span>
          <KartIqDial value={racer.kartIq} size={62} className="mt-1.5" />
        </button>
        <div className="rounded-2xl border border-line bg-card p-3.5">
          <span className="label flex h-4 items-center">{post ? "BEST FINISH" : last ? mk(last.year) : "LAST YEAR"}</span>
          {card ? (
            <span className="mt-1 flex items-baseline justify-between gap-1">
              <span className="font-display text-4xl">{ordinal(card.place)}</span>
              <span className="text-sm text-muted">{card.note}</span>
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
        <h2 className="label mb-2">{racer.history.length ? "PLACES AND KART IQ" : "PAST RESULTS"}</h2>
        {racer.history.length ? <KartIqChart points={racer.history} results={racer.results} /> : <Empty>First tournament. No results yet.</Empty>}
        <p className="mt-2.5 text-xs text-muted">
          Want to view previous brackets in full (and contest the results)?{" "}
          <Link href="/past" className="font-bold text-cyan underline">View past tournaments here</Link>
        </p>
      </section>

      {post && <EveryRace racerId={racer.id} />}

      {info === "kartIq" && <KartIqPopup value={racer.kartIq} onClose={() => setInfo(null)} />}
      <Sheet open={!!info && info !== "kartIq"} onClose={() => setInfo(null)} title={info && info !== "kartIq" ? BADGE_NAME[info.kind].toUpperCase() : undefined} back={false}>
        {info && info !== "kartIq" && (
          <>
            <BadgeIcon kind={info.kind} size={56} />
            <p className="my-4 text-[15px] leading-relaxed">{badgeText(info, last ? mk(last.year) : "")}</p>
          </>
        )}
        <Btn className="btn-gold w-full" onClick={() => setInfo(null)}>Got it</Btn>
      </Sheet>
    </div>
  );
}
