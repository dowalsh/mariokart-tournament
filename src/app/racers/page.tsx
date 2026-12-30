"use client";
import { useState } from "react";
import { Loading } from "@/components/Btn";
import { AddRacer } from "@/components/admin/People";
import { KartIqDial } from "@/components/Icons";
import { Shell } from "@/components/Shell";
import { StaffBox, useStaff } from "@/components/Staff";
import { AvatarLink, Empty, NameLink, OffGrid, Pill, Place } from "@/components/ui";
import { useBoard, useRacers } from "@/lib/client";
import { isOut } from "@/lib/finishing";
import { mk } from "@/lib/format";
import { plain } from "@/lib/names";
import { kartIqRanks, sortRacers, type RacerSort } from "@/lib/racerSort";

const COLS = "grid grid-cols-[minmax(0,1fr)_92px_72px] items-center";

export default function RacersPage() {
  const { data } = useRacers();
  const [sort, setSort] = useState<RacerSort>("lastYear");
  const { admin } = useStaff();
  const { data: board } = useBoard();
  const [show, setShow] = useState<"all" | "racing" | "in">("all");
  const pill = (key: "racing" | "in", label: string) => <Pill on={show === key} onClick={() => setShow(show === key ? "all" : key)}>{label}</Pill>;
  const [search, setSearch] = useState("");
  if (!data || !board) return <Shell><Loading /></Shell>;
  const field = show === "all" ? data : data.filter((r) => r.racing && (show === "racing" || !isOut(board, r.id)));
  const ranks = sort === "kartIq" ? kartIqRanks(field) : null; // of everyone listed, so searching doesn't renumber
  const latest = data.find((r) => r.results.length)?.results[0].year; // the same newest tournament for everyone
  const find = plain(search.trim());
  const rows = sortRacers(field.filter((r) => `${plain(r.name)} ${plain(r.realName)}`.includes(find)), sort);
  const heading = (key: RacerSort, label: string, side = "justify-center") => (
    <button type="button" aria-pressed={sort === key} aria-label={`Sort by ${label}`} onClick={() => setSort(key)} className={`flex h-10 items-center ${side} gap-1 ${sort === key ? "text-gold" : ""}`}>
      {label.toUpperCase()}
      <span aria-hidden className={sort === key ? "" : "text-line2"}>{key === "name" ? "A–Z" : "▼"}</span>
    </button>
  );
  return (
    <Shell>
      <h1 className="sr-only">Racers</h1>
      {admin && <StaffBox role="ADMIN" title="Add a racer" fold className="mx-4 mt-3"><AddRacer /></StaffBox>}
      <div className="px-4 pt-3">
        <input type="search" aria-label="Search racers" className="input mb-2" placeholder="Search racers" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
        <div className="flex gap-2">{pill("racing", "Racing this year")}{pill("in", "Still in")}</div>
        <div className={`${COLS} mt-1 border-b border-line text-[11px] font-extrabold tracking-[0.06em] text-muted`}>
          {heading("name", "Racer", "justify-start")}
          {heading("lastYear", latest ? mk(latest) : "Last year")}
          {heading("kartIq", "Kart IQ")}
        </div>
        {rows.length === 0 && <div className="pt-4"><Empty>{find && field.length > 0 ? `No racers match "${search.trim()}".` : show !== "all" ? "Nobody is in the draw yet." : "No racers yet."}</Empty></div>}
        <ul>
          {rows.map((r) => (
            <li key={r.id} className={`${COLS} border-b py-2.5 ${r.racing ? "border-line" : "border-dashed border-line2 opacity-45"}`}>
              <span className="flex min-w-0 items-center gap-2.5">
                {ranks && <span className="w-6 shrink-0 text-center text-sm font-extrabold tabular-nums text-muted">{ranks.get(r.id) ?? <span aria-label="No rank yet">–</span>}</span>}
                <span className={`shrink-0 rounded-xl border-2 border-dashed p-0.5 ${r.racing ? "border-transparent" : "border-ink"}`}><AvatarLink user={r} size={34} /></span>
                <NameLink user={r} className="truncate py-1.5 text-[15px] font-bold" />
                {!r.racing && <span className="sr-only">Not racing this year</span>}
              </span>
              <span className="text-center">{r.lastYear ? <Place n={r.lastYear} /> : <OffGrid className="text-[13px]" />}</span>
              <span className="flex justify-center"><KartIqDial value={r.kartIq} /></span>
            </li>
          ))}
        </ul>
      </div>
    </Shell>
  );
}
