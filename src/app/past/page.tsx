"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { LinkBtn, Loading } from "@/components/Btn";
import { usePostSeason } from "@/components/Mode";
import { PostHeader, PostTabs } from "@/components/Shell";
import { euro } from "@/lib/format";
import { FoldCard } from "@/components/admin/Card";
import { ContestSheet } from "@/components/past/ContestSheet";
import { PastBracket, PastTimes, type Doubt } from "@/components/past/PastBracket";
import { PastContests } from "@/components/past/PastContests";
import { StaffBox, useAdminData } from "@/components/Staff";
import { Empty } from "@/components/ui";
import { useBoard, usePast } from "@/lib/client";

/** Past years' brackets. Tapping a racer opens their profile. Only a race with asterisks in it can be flagged as wrong. */
export default function PastPage() {
  const [year, setYear] = useState<number | null | undefined>(); // undefined until the address has been read, null = newest
  const { data: past, error } = usePast(year ?? null);
  const { data: admin } = useAdminData();
  const post = usePostSeason();
  const { data: board } = useBoard();
  const [target, setTarget] = useState<Doubt | null>(null);
  useEffect(() => setYear(Number(new URLSearchParams(window.location.search).get("year")) || null), []);
  const pick = (y: number) => {
    setYear(y);
    window.history.replaceState(null, "", `/past?year=${y}`);
  };
  const ready = year !== undefined && past;
  const marks = past?.races.flatMap((r) => r.finishes.map((f) => f.confidence)) ?? [];
  const legend = [
    marks.includes("LIKELY") && "* worked out from what we know.",
    marks.includes("GUESS") && "** best guess, such as time trial order.",
    (marks.includes("LIKELY") || marks.includes("GUESS")) && "Think one of those is wrong? Tap its race's ⚑.",
    past?.races.some((r) => r.finishes.some((f) => f.place === null && f.through !== null)) && "A dot means nobody knows the order.",
    past?.racers.some((r) => r.joint) && "= means joint.",
  ].filter(Boolean);
  return (
    <>
    {post && <div className="hidden md:block"><div className="checker h-[14px]" /><PostHeader /></div>}
    <div className={`mx-auto min-h-screen max-w-md pb-28 lg:max-w-[1500px] ${post ? "md:pb-12" : ""}`}>
      <div className={`checker h-[14px] ${post ? "md:hidden" : ""}`} />
      <header className={`flex items-center justify-between gap-3 bg-panel px-4 py-3 ${post ? "md:bg-transparent" : ""}`}>
        {post ? <span className="w-[88px]" /> : <Link href="/" className="text-sm font-bold text-muted">← App</Link>}
        <h1 className="hud-title whitespace-nowrap text-2xl">{post ? "PAST RESULTS" : "PAST RACES"}</h1>
        <select
          aria-label="Year"
          className="h-11 rounded-xl border-2 border-gold bg-bg px-3 font-display text-lg text-gold disabled:opacity-50"
          disabled={!ready}
          value={past?.year ?? ""}
          onChange={(e) => pick(Number(e.target.value))}
        >
          {(past?.years ?? []).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </header>
      {admin && admin.pastContests.length > 0 && (
        <StaffBox role="ADMIN" title={`Contested results (${admin.pastContests.length})`} fold className="mx-4 mt-3"><PastContests items={admin.pastContests} /></StaffBox>
      )}
      {error && !past ? (
        <div className="p-4"><Empty>Couldn&apos;t load the past races. Try again in a minute.</Empty></div>
      ) : past === null ? (
        <div className="p-4"><Empty>No past races yet.</Empty></div>
      ) : !ready ? (
        <Loading />
      ) : (
        <>
          <div className="px-4 py-3 text-center">
            <p className="text-sm"><b className="text-gold">{past.racers.length} racers.</b> {past.summary}</p>
            {past.raisedCents !== null && <p className="mt-1 text-sm"><b className="text-pink">{euro(past.raisedCents, { whole: true })}</b> raised for charity.</p>}
            <p className="mt-1 text-sm font-bold text-cyan">Tap a racer to see their profile.</p>
          </div>
          {/* The only year whose bets the app has: the one still on the board. */}
          {post && past.year === past.years[0] && !!board?.heats.length && (
            <div className="mx-auto max-w-md px-4 pb-4"><LinkBtn href="/feed" className="btn-ghost w-full">MK26 bets and leaderboard</LinkBtn></div>
          )}
          <PastBracket key={past.year} past={past} onFlag={setTarget} />
          {legend.length > 0 && <p className="px-4 pt-3 text-xs text-muted">{legend.join(" ")}</p>}
          {past.racers.some((r) => r.trial) && <div className="px-4 pt-5"><FoldCard key={past.year} title="Time trials"><PastTimes racers={past.racers} /></FoldCard></div>}
          <ContestSheet year={past.year} target={target} onClose={() => setTarget(null)} />
        </>
      )}
      {post && <PostTabs />}
    </div>
    </>
  );
}
