"use client";
import { useState } from "react";

export function Card({ id, title, children }: { id?: string; title?: string; children: React.ReactNode }) {
  return (
    <section id={id} className="mb-3 scroll-mt-3 rounded-2xl bg-card p-4">
      {title && <h2 className="label mb-3">{title.toUpperCase()}</h2>}
      {children}
    </section>
  );
}

/** A card that starts closed, for things you rarely need. */
export function FoldCard({ id, title, startOpen = false, children }: { id?: string; title: string; startOpen?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(startOpen);
  return (
    <section id={id} className="mb-3 scroll-mt-3 rounded-2xl bg-card">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center justify-between p-4 text-left font-extrabold">
        {title}
        <span aria-hidden className="text-muted">{open ? "▴" : "▾"}</span>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}
