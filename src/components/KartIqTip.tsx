"use client";
import { useEffect, useState } from "react";
import { Btn } from "./Btn";
import { KartIqDial } from "./Icons";

/** What Kart IQ is, in the middle of the screen under a big speedo. Tapping anywhere closes it. */
export function KartIqPopup({ value, name, onClose }: { value: number | null; name?: string; onClose: () => void }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-6" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="Kart IQ" className="flex w-full max-w-xs flex-col items-center rounded-3xl border-2 border-cyan bg-panel p-5 text-center">
        <KartIqDial value={value} size={150} />
        {name && <p className="mt-1 max-w-full truncate text-sm font-extrabold">{name}</p>}
        <h2 className="mt-3 font-display text-2xl text-cyan">KART IQ</h2>
        <p className="mt-2 text-[15px] leading-relaxed">
          A Karting Performance Indicator (KPI) tracked by our analyst team, based on past tournaments participated in. More recent years are weighted higher.
        </p>
        <p className="mt-2 text-[15px] font-bold leading-relaxed">Approximates percentile of racer performance.</p>
        <Btn type="button" className="btn-gold mt-4 w-full" onClick={onClose}>Got it</Btn>
      </div>
    </div>
  );
}

/** The small speedo beside a racer's odds. Tapping it says what Kart IQ is. */
export function KartIqTip({ value, name }: { value: number | null; name?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-label={`Kart IQ ${value ?? "new"}. What is Kart IQ?`} onClick={() => setOpen(true)} className="-mx-1.5 -my-2 flex px-1.5 py-2">
        <KartIqDial value={value} size={27} />
      </button>
      {open && <KartIqPopup value={value} name={name} onClose={() => setOpen(false)} />}
    </>
  );
}
