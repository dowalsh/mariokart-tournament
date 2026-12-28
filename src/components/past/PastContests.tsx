"use client";
import Link from "next/link";
import { Btn } from "../Btn";
import { quiet, run, type Admin } from "../Staff";

const when = (d: Date | string) => new Date(d).toLocaleString("en-IE", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/** Past results people say are wrong: in the admin To do, and on the past brackets page. */
export function PastContests({ items }: { items: Admin["pastContests"] }) {
  return (
    <ul className="flex flex-col gap-2">
      {items.map((c) => (
        <li key={c.id} className="rounded-xl bg-bg p-3">
          <p className="font-bold"><span className="text-gold">{c.year}</span> · {c.about}</p>
          <p className="mt-1 whitespace-pre-wrap break-words text-sm">{c.text}</p>
          <p className="mt-1 text-xs text-muted">{c.byName}{!c.userId && " (not signed in)"} · {when(c.createdAt)}</p>
          <div className="mt-2 flex items-center justify-between gap-2">
            <Link href={`/past?year=${c.year}`} className="text-sm font-bold text-cyan underline">See {c.year}</Link>
            <Btn className="btn-staff h-9 text-sm" onClick={() => quiet(run("handlePastContest", { id: c.id }, "Marked as sorted"))}>Sorted</Btn>
          </div>
        </li>
      ))}
    </ul>
  );
}
