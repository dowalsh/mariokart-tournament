"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBoard, useMe } from "@/lib/client";

/** Big and hard to miss, for a racer with no time yet. Gone once they have one, or Round 1 is out. */
export function TimeTrialBanner() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const path = usePathname();
  const racerId = me?.me?.user.racerId;
  const mine = racerId && board?.timeTrial.rows.find((r) => r.racerId === racerId);
  if (!board?.timeTrial.open || !mine || mine.ms !== null) return null;
  return (
    <Link href="/time-trial" aria-current={path === "/time-trial" ? "page" : undefined} className="flex items-center justify-center gap-3 bg-pink px-4 py-4 text-bg">
      <span aria-hidden className="text-3xl">⏱️</span>
      <span className="flex flex-col">
        <span className="font-display text-xl italic leading-tight">SET YOUR TIME TRIAL ASAP</span>
        <span className="text-sm font-extrabold">{board.event.trialTrack ? `The track is ${board.event.trialTrack}. ` : "You don't have a time yet. "}Tap here.</span>
      </span>
      <span aria-hidden className="text-2xl font-extrabold">→</span>
    </Link>
  );
}
