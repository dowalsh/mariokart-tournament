"use client";
import { useState } from "react";
import { Loading } from "@/components/Btn";
import { Shell } from "@/components/Shell";
import { AvatarLink, Empty, NameLink, OffGrid, Pill, Place, RacingStatus } from "@/components/ui";
import { useRacers } from "@/lib/client";
import { sortRacers, type RacerSort } from "@/lib/racerSort";

const COLS = "grid grid-cols-[minmax(0,1fr)_92px_72px] items-center";

export default function RacersPage() {
  const { data } = useRacers();
  const [sort, setSort] = useState<RacerSort>("lastYear");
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
            <li key={r.id} className={`${COLS} border-b border-line py-2.5`}>
              <span className="flex min-w-0 items-center gap-2.5">
                <AvatarLink user={r} size={34} />
                <span className="flex min-w-0 flex-col gap-1">
                  <NameLink user={r} className="truncate text-[15px] font-bold" />
                  <RacingStatus racing={r.racing} />
                </span>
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
