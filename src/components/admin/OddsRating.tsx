"use client";
import { Btn } from "@/components/Btn";
import { MAX_KART_IQ, NEW_KART_IQ } from "@/lib/kartIq";

const STEP = 10;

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
