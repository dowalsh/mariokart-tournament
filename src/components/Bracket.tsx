import { Avatar, StateBadge } from "@/components/ui";
import type { PublicState } from "@/lib/state";

/** The whole bracket side by side, for the TV. Phones get BracketPager. */
export function Bracket({ board, big }: { board: PublicState; big?: boolean }) {
  const user = (id: string) => board.racers.find((u) => u.id === id);
  return (
    <div className="flex gap-3 overflow-x-auto p-4">
      {board.rounds.map((r) => (
        <div key={r.id} className={`flex shrink-0 flex-col gap-2 ${big ? "w-64" : "w-52"}`}>
          <div className="text-[11px] font-extrabold tracking-[0.14em] text-cyan">{r.label.toUpperCase()}</div>
          {r.heatIds.map((hid) => {
            const h = board.heats.find((x) => x.id === hid)!;
            const order = h.result?.order ?? h.racers.map((x) => x.id);
            return (
              <div key={hid} className="rounded-xl bg-card p-2">
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="font-display text-sm text-gold">{h.label.toUpperCase()}</span>
                  <StateBadge state={h.state} />
                </div>
                {order.map((id, i) => (
                  <div key={id} className={`flex items-center gap-2 py-0.5 text-sm ${h.result && i < 2 ? "font-extrabold text-ink" : "text-muted"}`}>
                    <span className="w-4 text-center font-display text-xs">{h.result ? i + 1 : "·"}</span>
                    <Avatar user={user(id)} size={20} />
                    <span className="truncate">{user(id)?.name}</span>
                    {h.result && !h.result.approved && i === 0 && <span className="ml-auto text-[9px] text-gold">TENT.</span>}
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}
