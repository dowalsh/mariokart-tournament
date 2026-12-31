"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Btn, Loading } from "@/components/Btn";
import { AddRacer } from "@/components/admin/People";
import { Compare, COMPARE_MAX, CompareSpots } from "@/components/Compare";
import { KartIqDial, LevelIcon } from "@/components/Icons";
import { usePostSeason } from "@/components/Mode";
import { Shell } from "@/components/Shell";
import { StaffBox, useStaff } from "@/components/Staff";
import { AvatarLink, Empty, NameLink, OffGrid, Pill, Place } from "@/components/ui";
import { useBoard, useRacers } from "@/lib/client";
import { comparedIn, comparePath } from "@/lib/compareLink";
import { isOut } from "@/lib/finishing";
import { mk } from "@/lib/format";
import { plain } from "@/lib/names";
import { kartIqRanks, sortRacers, type RacerSort } from "@/lib/racerSort";

const SEASON_COLS = "grid grid-cols-[minmax(0,1fr)_92px_72px] items-center";
const POST_COLS = "grid grid-cols-[minmax(0,1fr)_52px_66px_54px] items-center md:grid-cols-[minmax(0,1fr)_120px_130px_100px]";

export default function RacersPage() {
  const { data: everyone } = useRacers();
  const post = usePostSeason();
  const [picked, setSort] = useState<RacerSort | null>(null);
  const sort = picked ?? (post ? "kartIq" : "lastYear");
  // The spots for comparing: two (null = empty), growing to four as more are picked. Or null when not comparing. The front page links here with it on (?compare=1),
  // and a profile with that racer already in the first. The address follows who's picked, and a link to two or more opens their comparison.
  const [spots, setSpots] = useState<(string | null)[] | null>(null);
  const [comparing, setComparing] = useState(false);
  const loaded = !!everyone;
  useEffect(() => {
    if (!loaded) return;
    const who = new URLSearchParams(window.location.search).get("compare");
    if (who === null) return;
    const ids = comparedIn(who, everyone, COMPARE_MAX);
    setSpots([...ids, null, null].slice(0, Math.max(2, ids.length)));
    setComparing(ids.length > 1);
    // Only as the page opens, not each time the list refreshes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded]);
  const toggleCompare = () => {
    window.history.replaceState(null, "", spots ? "/racers" : "/racers?compare=1"); // so coming back here doesn't start it again
    setSpots(spots ? null : [null, null]);
    setComparing(false);
  };
  const { admin } = useStaff();
  const { data: board } = useBoard();
  const [show, setShow] = useState<"all" | "racing" | "in">("all");
  const pill = (key: "racing" | "in", label: string) => <Pill on={show === key} onClick={() => setShow(show === key ? "all" : key)}>{label}</Pill>;
  // Post-season filters. Both can be on at once.
  const [racedLast, setRacedLast] = useState(false);
  const [regulars, setRegulars] = useState(false);
  const [search, setSearch] = useState("");
  const searchBox = useRef<HTMLInputElement>(null);
  const data = everyone;
  if (!data || !board) return <Shell><Loading /></Shell>;
  const inSpots = post && spots ? spots.map((id) => data.find((r) => r.id === id) ?? null) : null;
  const ticked = inSpots?.flatMap((r) => r ?? []) ?? null;
  const ids = inSpots?.map((r) => r?.id ?? null) ?? [];
  const pick = (next: (string | null)[]) => {
    setSpots(next);
    setComparing(false);
    window.history.replaceState(null, "", comparePath(next.flatMap((id) => id ?? []), data));
  };
  const empty = (at: number) => pick(ids.length > 2 ? ids.filter((_, i) => i !== at) : ids.map((id, i) => (i === at ? null : id)));
  const tick = (id: string) => {
    if (ids.includes(id)) empty(ids.indexOf(id));
    else if (ids.includes(null)) pick(ids.map((x, i) => (i === ids.indexOf(null) ? id : x)));
    else if (ids.length < COMPARE_MAX) pick([...ids, id]);
  };
  const COLS = post ? POST_COLS : SEASON_COLS;
  const field = post ? data.filter((r) => (!racedLast || r.lastYear !== null) && (!regulars || r.appearances >= 2)) : show === "all" ? data : data.filter((r) => r.racing && (show === "racing" || !isOut(board, r.id)));
  const ranks = sort === "kartIq" ? kartIqRanks(field) : null; // of everyone listed, so searching doesn't renumber
  const latest = data.find((r) => r.results.length)?.results[0].year; // the same newest tournament for everyone
  const find = plain(search.trim());
  const rows = sortRacers(field.filter((r) => `${plain(r.name)} ${plain(r.realName)}`.includes(find)), sort);
  const heading = (key: RacerSort, label: string, side = "justify-center", says = label) => (
    <button type="button" aria-pressed={sort === key} aria-label={`Sort by ${says}`} onClick={() => setSort(key)} className={`flex h-10 items-center ${side} ${post ? "gap-0.5 leading-tight" : "gap-1"} ${sort === key ? "text-gold" : ""}`}>
      {label.toUpperCase()}
      {/* Four columns leave no room for an arrow on each. */}
      {(!post || key === "name" || sort === key) && <span aria-hidden className={sort === key ? "" : "text-line2"}>{key === "name" ? "A–Z" : "▼"}</span>}
    </button>
  );
  return (
    <Shell>
      <h1 className="sr-only">Racers</h1>
      {admin && !post && <StaffBox role="ADMIN" title="Add a racer" fold className="mx-4 mt-3"><AddRacer /></StaffBox>}
      <div className="px-4 pt-3">
        <div className="mb-2 flex gap-2">
          <input ref={searchBox} type="search" aria-label="Search racers" className="input min-w-0" placeholder="Search racers" autoComplete="off" value={search} onChange={(e) => setSearch(e.target.value)} />
          {post && <Btn className={`${ticked ? "btn-ghost" : "btn-go"} !h-[52px] shrink-0 whitespace-nowrap text-sm`} onClick={toggleCompare}>{ticked ? "Cancel" : "Compare racers"}</Btn>}
        </div>
        <div className="flex flex-wrap gap-2">
          {!post && <>{pill("racing", "Racing this year")}{pill("in", "Still in")}</>}
          {post && <><Pill on={racedLast} onClick={() => setRacedLast(!racedLast)}>Raced last year</Pill><Pill on={regulars} onClick={() => setRegulars(!regulars)}>2+ appearances</Pill></>}
        </div>
        {/* Stays in view under the top bar (h-12, md:h-16) while they scroll for the next one. */}
        {inSpots && <div className="sticky top-12 z-20 -mx-4 mt-1 bg-bg px-4 py-2 md:top-16"><CompareSpots spots={inSpots} onEmpty={empty} onMore={() => searchBox.current?.focus()} /></div>}
        <div className={`${COLS} mt-1 border-b border-line text-[11px] font-extrabold tracking-[0.06em] text-muted`}>
          {heading("name", "Racer", "justify-start")}
          {post && heading("appearances", "MKs", "justify-center", "appearances")}
          {heading("lastYear", post ? "Last year" : latest ? mk(latest) : "Last year")}
          {heading("kartIq", "Kart IQ")}
        </div>
        {rows.length === 0 && <div className="pt-4"><Empty>{find && field.length > 0 ? `No racers match "${search.trim()}".` : show !== "all" ? "Nobody is in the draw yet." : "No racers yet."}</Empty></div>}
        <ul>
          {rows.map((r) => (
            <li key={r.id} className={`${COLS} border-b py-2.5 ${post || r.racing || ticked ? "border-line" : "border-dashed border-line2 opacity-45"} ${ticked?.includes(r) ? "rounded-xl bg-cardhi" : ""} relative`}>
                {ticked && <button type="button" aria-pressed={ticked.includes(r)} aria-label={`Compare ${r.name}`} disabled={!ticked.includes(r) && ticked.length === COMPARE_MAX} onClick={() => tick(r.id)} className={`absolute inset-0 z-10 rounded-xl ${ticked.includes(r) ? "ring-2 ring-inset ring-cyan" : ""}`} />}
              {/* The whole row opens their profile. The name inside is the link for keyboards and screen readers. */}
              {post && !ticked && <Link href={`/racer/${r.id}`} aria-hidden tabIndex={-1} className="absolute inset-0 z-10 rounded-xl hover:bg-ink/5 active:bg-ink/10" />}
              <span className={`flex min-w-0 items-center ${post ? "gap-1.5" : "gap-2.5"}`}>
                {ranks && <span className={`${post ? "w-5" : "w-6"} shrink-0 text-center text-sm font-extrabold tabular-nums text-muted`}>{ranks.get(r.id) ?? <span aria-label="No rank yet">–</span>}</span>}
                <span className={`shrink-0 ${post ? "" : "rounded-xl border-2 border-dashed p-0.5"} ${post || r.racing || ticked ? "border-transparent" : "border-ink"}`}><AvatarLink user={r} size={34} /></span>
                <NameLink user={r} className="truncate py-1.5 text-[15px] font-bold" />
                {!post && !r.racing && <span className="sr-only">Not racing this year</span>}
              </span>
              {post && (
                <span className="flex items-center justify-center gap-1">
                  <LevelIcon level={r.level} size={20} />
                  <span className="font-display text-[17px]"><span className="sr-only">{r.level}, appearances: </span>{r.appearances}</span>
                </span>
              )}
              <span className="text-center">{r.lastYear ? <Place n={r.lastYear} /> : <OffGrid className="text-[13px]" />}</span>
              <span className="flex justify-center"><KartIqDial value={r.kartIq} /></span>
            </li>
          ))}
        </ul>
      </div>
      {ticked && ticked.length > 1 && (
        <div className="sticky bottom-[84px] md:bottom-5 z-20 mx-4 mt-3">
          <Btn className="btn-gold w-full shadow-[0_0_0_6px_#0B0B1A]" onClick={() => setComparing(true)}>Compare them</Btn>
        </div>
      )}
      {comparing && ticked && ticked.length > 1 && <Compare racers={ticked} path={comparePath(ticked.map((r) => r.id), data)} onClose={() => setComparing(false)} />}
    </Shell>
  );
}
