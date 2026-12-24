// Between rounds: who got through, then who races who next.
import { Avatar } from "@/components/ui";
import { bracketPages } from "@/lib/bracketPages";
import type { PublicState } from "@/lib/state";

const title = "font-display text-4xl italic leading-tight text-gold [text-shadow:4px_4px_0_#FF3D8B]";
const next = (label: string) => (label === "Final" ? "THE FINAL" : label === "Semi-finals" || label === "Quarter-finals" ? `THE ${label.toUpperCase()}` : label.toUpperCase());

export function TvThrough({ board }: { board: PublicState }) {
  const round = board.rounds[board.rounds.length - 1];
  const upcoming = bracketPages(board.rounds)[board.rounds.length];
  const through = round.heatIds.flatMap((id) => {
    const h = board.heats.find((x) => x.id === id)!;
    return (h.result?.order ?? []).slice(0, h.through).map((racerId, i) => ({ racer: board.racers.find((r) => r.id === racerId), from: `${i ? "2nd" : "Won"} ${h.label}` }));
  });
  // An even number across keeps the two from each race side by side.
  const cols = through.length > 8 ? 4 : through.length > 1 ? 2 : 1;
  const rows = Math.ceil(through.length / cols);
  const size = cols === 4 ? { photo: rows > 4 ? 40 : 56, name: "text-lg" } : rows > 2 ? { photo: 76, name: "text-3xl" } : { photo: 140, name: "text-4xl" };
  return (
    <div className="flex h-full flex-col gap-3">
      <h1 className={title}>{through.length} THROUGH TO {next(upcoming?.label ?? "")}</h1>
      <div className="grid min-h-0 flex-1 gap-2.5" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {through.map(({ racer, from }) => (
          <div key={racer?.id} className="flex min-w-0 items-center gap-3 rounded-xl border-2 border-line bg-card px-2.5">
            <Avatar user={racer} size={size.photo} />
            <div className="min-w-0">
              <div className={`line-clamp-2 font-extrabold leading-tight break-words ${size.name}`}>{racer?.name}</div>
              <div className="text-base font-bold text-go">{from}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function TvLineUp({ board }: { board: PublicState }) {
  const round = board.rounds[board.rounds.length - 1];
  const heats = round.heatIds.map((id) => board.heats.find((h) => h.id === id)!);
  const cols = heats.length > 6 ? 3 : heats.length > 1 ? 2 : 1;
  const rows = Math.ceil(heats.length / cols);
  const size = rows === 1 ? { photo: 72, name: "text-3xl" } : rows === 2 ? { photo: 38, name: "text-2xl" } : { photo: 24, name: "text-lg" };
  return (
    <div className="flex h-full flex-col gap-3">
      <h1 className={title}>{round.label === "Final" ? "IN THE FINAL" : `${round.label.toUpperCase()} LINE-UP`}</h1>
      <div className="grid min-h-0 flex-1 gap-3" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`, gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
        {heats.map((h) => {
          const wii = h.wiiSlot === "WII1" || h.wiiSlot === "WII2" ? board.event.wiiNames[h.wiiSlot] : null;
          return (
            <div key={h.id} className={`flex min-w-0 flex-col rounded-2xl border-2 bg-card px-4 py-2 ${wii ? "border-cyan" : "border-line2"}`}>
              <div className="flex items-center justify-between gap-3">
                <h2 className="shrink-0 font-display text-2xl italic text-gold">{h.label.toUpperCase()}</h2>
                {wii && <span className="truncate font-extrabold tracking-wider text-cyan">{wii.toUpperCase()}</span>}
              </div>
              <div className="flex min-h-0 flex-1 flex-col justify-around">
                {h.racers.map((r) => {
                  const racer = board.racers.find((x) => x.id === r.id);
                  return (
                    <div key={r.id} className="flex min-w-0 items-center gap-3">
                      <Avatar user={racer} size={size.photo} />
                      <span className={`font-extrabold leading-tight ${size.name} ${rows === 1 ? "line-clamp-2" : "truncate"}`}>{racer?.name}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
