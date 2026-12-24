"use client";
import { useState } from "react";
import { FoldArrow } from "@/components/ui";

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
        <FoldArrow open={open} className="text-muted" />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  );
}

/** A list of racers inside a card, starting closed. Put the count in the title, so nobody is missed. `warn`: orange. */
export function FoldList({ title, warn, children }: { title: string; warn?: boolean; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className={`mt-3 rounded-xl border-2 border-dashed ${warn ? "border-orange" : "border-line2"}`}>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`label flex w-full items-center justify-between p-3 text-left ${warn ? "!text-orange" : ""}`}>
        {title.toUpperCase()}
        <FoldArrow open={open} />
      </button>
      {open && <div className="px-3 pb-3">{children}</div>}
    </div>
  );
}
