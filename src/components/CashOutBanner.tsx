"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBoard, useMe } from "@/lib/client";
import { euro } from "@/lib/format";

/** Night over: sends anyone with money left to Me, where they cash out. Same rule as the button there. */
export function CashOutBanner() {
  const path = usePathname();
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const balance = me?.me?.user.balanceCents ?? 0;
  if (board?.event.status !== "NIGHT_OVER" || balance <= 0 || me?.me?.cashOut || path === "/me") return null;
  return (
    <Link href="/me" className="flex items-center justify-center gap-2 bg-gold px-4 py-3 text-center text-base font-extrabold text-bg">
      <span>The night is over! Cash out your {euro(balance)}</span>
      <span aria-hidden>→</span>
    </Link>
  );
}
