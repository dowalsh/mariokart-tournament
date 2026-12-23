"use client";
import Link from "next/link";
import { useBoard, useMe } from "@/lib/client";
import { myRace } from "@/lib/myRace";

/** Tells a racer their race is coming. Tapping it opens that Wii on the Racing page. */
export function RaceBanner() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const race = board && myRace(board, me?.me?.user.racerId);
  if (!race) return null;
  const n = race.wii === "WII1" ? 1 : 2;
  const name = board.event.wiiNames[race.wii];
  const now = race.kind === "now";
  return (
    <Link
      href={`/?wii=${n}`}
      className={`flex items-center justify-center gap-2 px-4 text-center font-extrabold text-bg ${now ? "bg-go py-3 text-base" : "bg-gold py-2 text-sm"}`}
    >
      <span>
        {now ? `Your Race Up Next: GO TO ${name.toUpperCase()} NOW` : `Your race soon: go to ${name}`}
        {!now && race.ahead > 0 && (
          <span className="block text-[11px]">{race.ahead === 1 ? "1 race" : `${race.ahead} races`} ahead of you in the queue</span>
        )}
      </span>
      <span aria-hidden>→</span>
    </Link>
  );
}
