"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useBoard, useMe } from "@/lib/client";
import { BETTING_OPENS } from "@/lib/phase";
import { euro } from "@/lib/format";
import { LinkBtn } from "./Btn";
import { CashOutBanner } from "./CashOutBanner";
import { CoinIcon, FaceIcon, HelmetIcon } from "./Icons";
import { RaceBanner } from "./RaceBanner";
import { TestBanner } from "./TestBanner";
import { TimeTrialBanner } from "./TimeTrialBanner";
import { SettleNotifier } from "./SettleNotifier";
import { useAdminData } from "./Staff";
import { canTopUp, openTopUp, TopUpHost } from "./TopUp";
import { todoCount } from "./admin/ToDo";
import { Switch } from "./ui";

// What's inside each tab. Racing opens on whatever's going on: Racers, then Time Trial, then Bracket.
export const BETTING = [
  { href: "/", label: "Place bets" },
  { href: "/feed", label: "See bets" },
  { href: "/leaderboard", label: "Leaderboard" },
];
export const RACING = [
  { href: "/time-trial", label: "Time Trial" },
  { href: "/bracket", label: "Bracket" },
  { href: "/racers", label: "Racers" },
];

export function CharityPill({ compact }: { compact?: boolean }) {
  const { data } = useBoard();
  if (!data) return null;
  return (
    <div className="flex -skew-x-[10deg] items-center gap-2 rounded-[10px] bg-pink px-3 py-1 text-bg">
      <span className={`skew-x-[10deg] font-display ${compact ? "text-base" : "text-lg"}`}>{euro(data.event.charityCents, { total: true })}</span>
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
  const { data: admin } = useAdminData();
  const todo = admin && board ? todoCount(admin, board) : 0;
  const user = me?.me?.user;
  const inBetting = BETTING.some((x) => x.href === path);
  const section = inBetting ? BETTING : RACING.some((x) => x.href === path) ? RACING : null;
  const preEvent = board?.event.status === "PRE_EVENT";
  const tabs = [
    { href: "/", label: "Betting", active: inBetting, icon: <CoinIcon /> },
    { href: board?.rounds.length ? "/bracket" : board?.timeTrial.open ? "/time-trial" : "/racers", label: "Racing", active: section === RACING || /^\/(racer|u)\//.test(path), icon: <HelmetIcon /> },
    { href: "/me", label: "Me", active: path === "/me" || path === "/comments", icon: <FaceIcon initial={(user?.name.trim()[0] ?? "M").toUpperCase()} /> },
  ];
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col">
      <div className="checker h-[14px] shrink-0" />
      <div className="sticky top-0 z-30">
        <TestBanner />
        <header className="flex items-center justify-between bg-panel px-4 py-2.5">
          {user ? (
            <div className="flex items-center gap-1">
              <Link href="/me" className="flex flex-col">
                <span className="label">BALANCE</span>
                <span className={`font-display text-xl ${user.balanceCents < 0 ? "text-pink" : ""}`}>{euro(user.balanceCents)}</span>
              </Link>
              {canTopUp(board, me) && (
                <button type="button" aria-label="Top up" onClick={() => openTopUp()} className="-my-1 flex h-11 w-9 items-center justify-center transition-transform active:scale-95">
                  <span aria-hidden className="flex h-7 w-7 items-center justify-center rounded-lg bg-gold text-bg">
                    <svg width="14" height="14" viewBox="0 0 14 14" stroke="currentColor" strokeWidth="3" strokeLinecap="round"><path d="M7 1.5v11M1.5 7h11" /></svg>
                  </span>
                </button>
              )}
            </div>
          ) : (
            <LinkBtn href="/join" className="btn-gold h-9 px-3 text-sm">Join!</LinkBtn>
          )}
          <div className="flex items-center gap-2">
            {(user?.role === "ADMIN") && (
              <Link href="/admin" aria-label={todo ? `Admin, ${todo} to do` : "Admin"} className="flex items-center gap-1 rounded-lg bg-violet px-2 py-1.5 text-[11px] font-extrabold text-bg">
                ADMIN{todo > 0 && <span className="rounded bg-pink px-1">{todo}</span>}
              </Link>
            )}
            {/* An admin's header also has the ADMIN button to fit. */}
            <CharityPill compact={user?.role === "ADMIN"} />
          </div>
        </header>
        <RaceBanner />
        <CashOutBanner />
        <TimeTrialBanner />
      </div>
      {preEvent && me && path !== "/join" && (
        <Link href={user ? "/racers" : "/join"} className="bg-cyan px-4 py-2 text-center text-sm font-extrabold text-bg">
          SIGN-UPS ARE OPEN · <span className="underline">{user ? "See the racers" : "Join now"}</span> <span aria-hidden>→</span>
        </Link>
      )}
      {board?.event.status === "SETUP" && (
        <div className="bg-cyan px-4 py-2 text-center text-sm font-extrabold text-bg">
          {board.heats.some((h) => h.suddenDeath && !h.noBets && h.state === "OPEN")
            ? "SUDDEN DEATH · Betting is open"
            : <>TIME TRIALS ARE ON · {BETTING_OPENS}</>}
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
      <main className="flex-1 pb-28">
        {section && !(preEvent && path === "/" && !user) && <Switch items={section} active={path} />}
        {children}
      </main>
      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 mx-auto grid max-w-md grid-cols-3 border-t border-line bg-[#10102A] pb-[max(12px,env(safe-area-inset-bottom))] pt-1.5">
        {tabs.map((t) => (
          <Link key={t.label} href={t.href} aria-current={t.active ? "page" : undefined} className={`flex flex-col items-center gap-0.5 pt-1 text-xs ${t.active ? "font-extrabold text-gold" : "font-semibold text-muted"}`}>
            <span className={t.active ? "" : "opacity-50 saturate-50"}>{t.icon}</span>
            {t.label}
          </Link>
        ))}
      </nav>
      {user && <SettleNotifier />}
      <TopUpHost />
    </div>
  );
}
