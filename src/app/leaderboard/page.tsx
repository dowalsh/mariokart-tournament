"use client";
import { Shell } from "@/components/Shell";
import { Avatar, NameLink } from "@/components/ui";
import { useBoard } from "@/lib/client";
import { rankUsers, scoreText } from "@/lib/leaderboard";

export default function LeaderboardPage() {
  const { data: board } = useBoard();
  const by = board?.event.leaderboardBy ?? "BALANCE";
  const rows = rankUsers(board?.users ?? []);
  return (
    <Shell>
      <h1 className="hud-title px-4 pt-4 text-3xl">LEADERBOARD</h1>
      {board && <p className="px-4 pt-1 text-sm text-muted">{by === "PROFIT" ? "By betting profit: winnings minus stakes on finished bets." : "By balance."}</p>}
      <ol className="flex flex-col gap-1.5 p-4">
        {rows.map((u, i) => (
          <li key={u.id} className="grid grid-cols-[28px_30px_minmax(0,1fr)_auto] items-center gap-2 rounded-xl bg-card px-3 py-2">
            <span className="font-display text-muted">{i + 1}</span>
            <Avatar user={u} />
            <NameLink user={u} className="truncate font-bold" />
            <span className={`font-display ${u.scoreCents < 0 ? "text-pink" : ""}`}>{scoreText(u.scoreCents, by)}</span>
          </li>
        ))}
      </ol>
    </Shell>
  );
}
