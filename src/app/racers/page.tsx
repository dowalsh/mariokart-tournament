"use client";
import { useState } from "react";
import { Loading } from "@/components/Btn";
import { AddRacer } from "@/components/admin/People";
import { Shell } from "@/components/Shell";
import { StaffBox, useStaff } from "@/components/Staff";
import { AvatarLink, Empty, NameLink, OffGrid, Pill, Place } from "@/components/ui";
import { useRacers } from "@/lib/client";
import { sortRacers, type RacerSort } from "@/lib/racerSort";

const COLS = "grid grid-cols-[minmax(0,1fr)_92px_72px] items-center";

export default function RacersPage() {
  const { data } = useRacers();
  const [sort, setSort] = useState<RacerSort>("lastYear");
  const { admin } = useStaff();
  const [racing, setRacing] = useState(false);
  if (!data) return <Shell><Loading /></Shell>;
  const rows = sortRacers(racing ? data.filter((r) => r.racing) : data, sort);
  const heading = (key: RacerSort, label: string) => (
    <button type="button" aria-pressed={sort === key} aria-label={`Sort by ${label}`} onClick={() => setSort(key)} className={`flex h-10 items-center justify-center gap-1 ${sort === key ? "text-gold" : ""}`}>
      {label.toUpperCase()}
      <span aria-hidden className={sort === key ? "" : "text-line2"}>▼</span>
    </button>
  );
  return (
    <Shell>
      <h1 className="sr-only">Racers</h1>
      {admin && <StaffBox role="ADMIN" title="Add a racer" fold className="mx-4 mt-3"><AddRacer /></StaffBox>}
      <div className="px-4 pt-3">
        <Pill on={racing} onClick={() => setRacing(!racing)}>Racing this year</Pill>
        <div className={`${COLS} mt-1 border-b border-line text-[11px] font-extrabold tracking-[0.06em] text-muted`}>
          <span>RACER</span>
          {heading("lastYear", "Last year")}
          {heading("kartIq", "Kart IQ")}
        </div>
        {rows.length === 0 && <div className="pt-4"><Empty>{racing ? "Nobody has claimed their racer yet." : "No racers yet."}</Empty></div>}
        <ul>
          {rows.map((r) => (
            <li key={r.id} className={`${COLS} border-b py-2.5 ${r.racing ? "border-line" : "border-dashed border-line2 opacity-45"}`}>
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={`shrink-0 rounded-xl border-2 border-dashed p-0.5 ${r.racing ? "border-transparent" : "border-ink"}`}><AvatarLink user={r} size={34} /></span>
                <NameLink user={r} className="truncate py-1.5 text-[15px] font-bold" />
                {!r.racing && <span className="sr-only">Not racing this year</span>}
              </span>
              <span className="text-center">{r.lastYear ? <Place n={r.lastYear} /> : <OffGrid className="text-[13px]" />}</span>
              <span className={`text-center text-cyan ${r.kartIq === null ? "text-sm" : "text-[22px] leading-none tabular-nums"}`}>{r.kartIq ?? "New"}</span>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
