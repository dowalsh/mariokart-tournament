"use client";
import { useBoard } from "@/lib/client";

/** On every screen during a test run, so nobody takes it for the real night. */
export function TestBanner({ big }: { big?: boolean }) {
  const { data: board } = useBoard();
  if (!board?.event.test) return null;
  return (
    <p className={`shrink-0 bg-orange text-center font-extrabold text-bg ${big ? "py-1.5 text-xl" : "px-4 py-1.5 text-sm"}`}>
      TEST RUN · Races and bets don&apos;t count
    </p>
  );
}
