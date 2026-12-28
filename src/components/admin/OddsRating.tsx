"use client";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, type Admin } from "@/components/Staff";
import { MAX_KART_IQ, NEW_KART_IQ } from "@/lib/kartIq";
import { ODDS_STEP as STEP } from "@/lib/oddsReview";
import { formatTime } from "@/lib/timeTrial";

/** A new racer's starting odds, up or down in tens. */
export function OddsStepper({ name, value, onChange }: { name: string; value: number; onChange: (value: number) => unknown }) {
  const button = (by: number, sign: string, label: string) => (
    <Btn
      aria-label={`${label} ${name}'s odds rating`}
      className="btn-staff h-11 w-11 !px-0 text-xl"
      disabled={by < 0 ? value <= 0 : value >= MAX_KART_IQ}
      onClick={() => onChange(Math.min(MAX_KART_IQ, Math.max(0, value + by)))}
    >
      {sign}
    </Btn>
  );
  return (
    <span className="flex items-center gap-2">
      {button(-STEP, "−", "Lower")}
      <b aria-live="polite" className="w-12 text-center font-display text-2xl text-ink">{Math.round(value)}</b>
      {button(STEP, "+", "Raise")}
    </span>
  );
}

/** Asked when approving someone with no past results. */
export function OddsRatingPrompt({ name, value, onChange }: { name: string; value: number; onChange: (value: number) => unknown }) {
  return (
    <div className="mt-3 rounded-xl border-2 border-violet p-3">
      <div className="flex items-center justify-between gap-3">
        <span className="font-extrabold text-ink">How good is {name}?</span>
        <OddsStepper name={name} value={value} onChange={onChange} />
      </div>
      <p className="mt-2 text-xs text-muted">Odds rating, on the Kart IQ scale. {NEW_KART_IQ} is usual for a new racer. Only admins see it.</p>
    </div>
  );
}

/**
 * While drawing a round: new racers' ratings as they'll be once it's published. Publishing takes the time trial's
 * suggestions, so there's nothing to do here unless an admin disagrees with one.
 */
export function OddsReview({ racers }: { racers: Admin["racerList"] }) {
  const [info, setInfo] = useState(false);
  const rows = racers.flatMap((r) => (r.odds ? [{ ...r.odds, id: r.id, name: r.name }] : []));
  if (!rows.length) return null;
  return (
    <div className="mb-3 rounded-xl border-2 border-violet p-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="font-extrabold">New racers&apos; odds ratings</h3>
        <button type="button" aria-expanded={info} aria-label="How are these worked out?" onClick={() => setInfo(!info)} className="-m-2 p-2">
          <span aria-hidden className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-violet text-xs font-extrabold text-violet">i</span>
        </button>
      </div>
      <p className="text-xs text-muted">Set when you publish. Change any you don&apos;t agree with.</p>
      {info && (
        <ul className="mt-2 list-disc rounded-lg bg-bg py-2 pl-7 pr-3 text-sm text-muted">
          <li>Fastest third of the time trial: <b className="text-ink">+{STEP}</b></li>
          <li>Middle third, or no time: <b className="text-ink">no change</b></li>
          <li>Slowest third: <b className="text-ink">−{STEP}</b></li>
          <li>Race results: <b className="text-ink">no change</b>. In past years, getting through a round didn&apos;t mean a new racer was underrated.</li>
        </ul>
      )}
      <ul className="mt-2">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between gap-2 border-t border-line py-2">
            <span className="min-w-0">
              <b className="block truncate text-sm">{r.name}</b>
              <span className="block text-xs text-muted">{r.ms === null ? "No time" : formatTime(r.ms)}</span>
              {r.suggested !== r.before && <span className={`block text-xs font-bold ${r.suggested > r.before ? "text-go" : "text-orange"}`}>was {Math.round(r.before)}</span>}
            </span>
            <OddsStepper name={r.name} value={r.suggested} onChange={(oddsRating) => quiet(run("setOddsRating", { id: r.id, oddsRating, inDraft: true }))} />
          </li>
        ))}
      </ul>
    </div>
  );
}
