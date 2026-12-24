"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBoard, useMe } from "@/lib/client";
import { euro } from "@/lib/format";
import { canCashOut } from "./CashOut";

/** Night over: sends everyone to the page where they cash out and see the comments. */
export function CashOutBanner() {
  const path = usePathname();
  const { data: board } = useBoard();
  const { data: me } = useMe();
  if (board?.event.status !== "NIGHT_OVER" || !me || path === "/comments") return null;
  const can = canCashOut(board, me);
  return (
    <Link href="/comments" className={`flex items-center justify-center gap-2 bg-gold px-4 text-center font-extrabold text-bg ${can ? "py-3 text-base" : "py-2 text-sm"}`}>
      <span>The night is over! {can ? `Cash out your ${euro(me.me!.user.balanceCents)}` : "How was MK26?"}</span>
      <span aria-hidden>→</span>
    </Link>
  );
}
