"use client";
import Link from "next/link";
import { useBoard, useMe } from "@/lib/client";
import { myRace } from "@/lib/myRace";
import { inFinal } from "@/lib/phase";
import { WIIS } from "@/lib/wii";

/** Tells a racer their race is coming. Tapping it opens that Wii on the Racing page. */
export function RaceBanner() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const race = board && myRace(board, me?.me?.user.racerId);
  if (!race) return null;
  const n = WIIS.indexOf(race.wii) + 1;
  const name = board.event.wiiNames[race.wii];
  const now = race.kind === "now";
  return (
    <Link
      href={`/?wii=${n}`}
      className={`flex items-center justify-center gap-2 px-4 text-center font-extrabold text-bg ${now ? "bg-go py-3 text-base" : "bg-gold py-2 text-sm"}`}
    >
      <span>{now ? `${inFinal(board) ? "Your Race" : "Your Race Up Next"}: GO TO ${name.toUpperCase()} NOW` : `Your race soon: go to ${name}`}</span>
      <span aria-hidden>→</span>
    </Link>
  );
}
