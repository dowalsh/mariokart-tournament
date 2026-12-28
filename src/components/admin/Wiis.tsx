"use client";
import { Btn } from "@/components/Btn";
import { pickWiis, WIIS, type Wii } from "@/lib/wii";

/** Tick the Wiis a round uses. One always stays ticked. */
export function WiiPicker({ label, names, value, onChange }: { label: string; names: Record<Wii, string>; value: Wii[]; onChange: (wiis: Wii[]) => void }) {
  return (
    <div role="group" aria-label={label.toLowerCase()}>
      <div className="label mb-2">{label}</div>
      <div className="grid grid-cols-3 gap-2">
        {WIIS.map((s) => {
          const on = value.includes(s);
          return (
            <Btn
              key={s}
              aria-pressed={on}
              disabled={on && value.length === 1}
              onClick={() => onChange(pickWiis(on ? value.filter((x) => x !== s) : [...value, s]))}
              className={`flex h-11 min-w-0 items-center justify-center gap-1.5 rounded-xl border-2 px-1 text-sm font-extrabold ${on ? "border-violet bg-violet/20 text-ink" : "border-line bg-bg text-dim"}`}
            >
              <span aria-hidden className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border-2 text-[11px] leading-none ${on ? "border-violet bg-violet text-bg" : "border-line2"}`}>{on ? "✓" : ""}</span>
              <span className="truncate">{names[s]}</span>
            </Btn>
          );
        })}
      </div>
    </div>
  );
}
