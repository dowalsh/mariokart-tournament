import { Avatar } from "@/components/ui";
import { rankUsers, scoreText } from "@/lib/leaderboard";
import { shortName } from "@/lib/shortName";
import type { PublicState } from "@/lib/state";

/** The top bettors, down the side. */
export function TvLeaders({ board, count, big }: { board: PublicState; count: number; big?: boolean }) {
  const by = board.event.leaderboardBy;
  return (
    <div className="min-h-0 rounded-2xl border-2 border-line bg-panel px-3 py-2.5">
      <h2 className="mb-1.5 text-[13px] font-extrabold tracking-[0.12em] text-cyan">{by === "PROFIT" ? "TOP BETTING PROFIT" : "TOP BALANCES"}</h2>
      {rankUsers(board.users).slice(0, count).map((u, i) => (
        <div key={u.id} className={`flex items-center gap-2 ${big ? "py-1.5 text-xl" : "py-[3px] text-[15px]"}`}>
          <span className="w-4 shrink-0 text-right font-display text-xs text-muted">{i + 1}</span>
          <Avatar user={u} size={big ? 32 : 26} />
          <span className="min-w-0 flex-1 truncate font-bold">{shortName(u.name, big ? 18 : 11)}</span>
          <span className={`shrink-0 font-display ${u.scoreCents < 0 ? "text-pink" : ""}`}>{scoreText(u.scoreCents, by)}</span>
        </div>
      ))}
    </div>
  );
}
