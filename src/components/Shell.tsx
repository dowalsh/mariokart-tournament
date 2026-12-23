"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBoard, useMe } from "@/lib/client";
import { euro, opensText } from "@/lib/format";
import { LinkBtn } from "./Btn";
import { RaceBanner } from "./RaceBanner";
import { SettleNotifier } from "./SettleNotifier";

const NAV = [
  { href: "/", label: "Racing", d: "M13 2L4 14h7l-1 8 9-12h-7z" },
  { href: "/bracket", label: "Bracket", d: "M4 4h5v6h6V4h5M9 20v-6h6v6M12 10v4" },
  { href: "/feed", label: "Feed", d: "M4 4h16v12H9l-5 4zM8 8.5h8M8 12h5" },
  { href: "/me", label: "My bets", d: "M8 8h8M8 12h8M8 16h5M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" },
  { href: "/leaderboard", label: "Leaderboard", d: "M5 20V10M12 20V4M19 20v-7" },
];

export function CharityPill({ compact }: { compact?: boolean }) {
  const { data } = useBoard();
  if (!data) return null;
  return (
    <div className="flex -skew-x-[10deg] items-center gap-2 rounded-[10px] bg-pink px-3 py-1 text-bg">
      <span className={`skew-x-[10deg] font-display ${compact ? "text-base" : "text-lg"}`}>{euro(data.event.charityCents)}</span>
      <span className="flex skew-x-[10deg] flex-col text-[10px] font-extrabold leading-tight">
        <span>RAISED</span>
        <span>OF {euro(data.event.targetCents, { whole: true })}</span>
      </span>
    </div>
  );
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { data: me } = useMe();
  const { data: board } = useBoard();
  const user = me?.me?.user;
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      <div className="checker h-[14px] shrink-0" />
      <div className="sticky top-0 z-30">
        <header className="flex items-center justify-between bg-panel px-4 py-2.5">
          {user ? (
            <Link href="/me" className="flex flex-col">
              <span className="label">BALANCE</span>
              <span className={`font-display text-xl ${user.balanceCents < 0 ? "text-pink" : ""}`}>{euro(user.balanceCents)}</span>
            </Link>
          ) : (
            <LinkBtn href="/join" className="btn-gold h-9 px-3 text-sm">Join!</LinkBtn>
          )}
          <div className="flex items-center gap-2">
            {(user?.role === "ADMIN") && (
              <Link href="/admin" className="rounded-lg border-2 border-line px-2 py-1 text-[11px] font-extrabold text-cyan">ADMIN</Link>
            )}
            <CharityPill />
          </div>
        </header>
        <RaceBanner />
      </div>
      {board?.event.status === "SETUP" && (
        <div className="bg-cyan px-4 py-2 text-center text-sm font-extrabold text-bg">
          PRE-RACE · {opensText(board.event.startsAt)}
        </div>
      )}
      {user?.status === "PENDING" && (
        <Link href="/join" className="bg-gold px-4 py-2 text-center text-sm font-extrabold text-bg">
          Waiting for approval - Rev €25 to join
        </Link>
      )}
      {user?.status === "REJECTED" && (
        <div className="bg-pink px-4 py-2 text-center text-sm font-extrabold text-bg">Not approved, talk to an admin</div>
      )}
      <main className="flex-1 pb-28">{children}</main>
      <nav className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-5 border-t border-line bg-[#10102A] pb-[max(14px,env(safe-area-inset-bottom))] pt-1.5">
        {NAV.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <Link key={n.href} href={n.href} className={`flex flex-col items-center gap-1 pt-1 text-[10px] ${active ? "font-extrabold text-gold" : "text-muted"}`}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><path d={n.d} /></svg>
              {n.label}
            </Link>
          );
        })}
      </nav>
      {user && <SettleNotifier />}
    </div>
  );
}
