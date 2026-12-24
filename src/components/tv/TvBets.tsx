import { Avatar } from "@/components/ui";
import { euro, lineLabel } from "@/lib/format";
import type { PublicState } from "@/lib/state";

/**
 * The latest bets beside a race, as speech bubbles like the ones under each race on phones, newest first.
 * A bet that doesn't fit wraps into a hidden column, so none is ever half shown.
 */
export function TvBets({ board }: { board: PublicState }) {
  return (
    <ul className="flex min-h-0 flex-1 flex-col flex-wrap gap-2 overflow-hidden">
      {board.latestBets.map((b) => (
        <li key={b.id} className="flex w-full gap-2">
          <Avatar user={b.user} size={34} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-extrabold leading-tight">{b.user.name}</div>
            <div className="mt-1 w-fit max-w-full rounded-xl rounded-tl-none bg-line px-2.5 py-1.5 leading-snug">
              {b.text && <p className="line-clamp-3 break-words text-[15px]">{b.text}</p>}
              <p className="text-[13px] font-bold">
                <b className="font-display text-base text-gold">{euro(b.stakeCents, { whole: true })}</b> {lineLabel(b.line, b.race)} <span className="whitespace-nowrap">{b.racerName}</span>
                {b.status !== "LOST" && <span className={`whitespace-nowrap ${b.status === "WON" ? "text-go" : "text-muted"}`}> · {b.status === "WON" ? "won" : "pays"} {euro(b.payoutCents)}</span>}
                {b.status === "LOST" && <span className="text-muted"> · lost</span>}
              </p>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
}
