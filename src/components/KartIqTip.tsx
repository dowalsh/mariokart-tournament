"use client";
import { useEffect, useState } from "react";
import { KartIqDial } from "./Icons";

export const KART_IQ_MEANING = "A Karting Performance Indicator (KPI) tracked by our analyst team, based on past tournaments participated in. More recent years are weighted higher.";

/** The small speedo beside a racer's odds. Tapping it says what Kart IQ is, right there; tapping anywhere closes it. */
export function KartIqTip({ value, up }: { value: number | null; /** Open above the speedo, for rows near the bottom of the screen. */ up?: boolean }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open]);
  return (
    <span className="relative flex">
      <button type="button" aria-label={`Kart IQ ${value ?? "new"}. What is Kart IQ?`} aria-expanded={open} onClick={() => setOpen(!open)} className="-mx-1.5 -my-2 flex px-1.5 py-2">
        <KartIqDial value={value} size={27} />
      </button>
      {open && (
        <>
          <span aria-hidden className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <span role="status" onClick={() => setOpen(false)} className={`absolute left-0 z-40 block w-60 rounded-xl border-2 border-cyan bg-panel p-3 text-[13px] leading-snug shadow-[0_8px_24px_rgb(0_0_0/0.6)] ${up ? "bottom-full mb-2" : "top-full mt-2"}`}>
            <b className="mb-1 block text-xs font-extrabold tracking-[0.14em] text-cyan">KART IQ</b>
            {KART_IQ_MEANING}
          </span>
        </>
      )}
    </span>
  );
}
