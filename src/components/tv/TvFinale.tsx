import { BadgeIcon } from "@/components/Icons";
import { Avatar, Place } from "@/components/ui";
import type { PublicState } from "@/lib/state";

// Second on the left, the champion in the middle, third on the right.
const STEPS = [
  { at: 1, photo: 160, block: "h-[85px]", tone: "border-[#C9C6F0]", name: "text-2xl" },
  { at: 0, photo: 185, block: "h-[120px]", tone: "border-gold", name: "text-3xl" },
  { at: 2, photo: 160, block: "h-[62px]", tone: "border-orange", name: "text-2xl" },
];

export function TvFinale({ board }: { board: PublicState }) {
  const last = board.rounds[board.rounds.length - 1];
  const final = board.champion ? board.heats.find((h) => h.id === last.heatIds[0]) : undefined;
  const order = final?.result?.order ?? [];
  const racer = (id?: string) => board.racers.find((r) => r.id === id);
  if (!order.length)
    return (
      <div className="flex h-full flex-col items-center justify-center gap-4 text-center">
        <h1 className="font-display text-7xl italic text-gold [text-shadow:5px_5px_0_#FF3D8B]">THAT&apos;S A WRAP!</h1>
        <p className="text-3xl font-bold">Thanks for racing, betting and giving.</p>
      </div>
    );
  return (
    <div className="flex h-full flex-col">
      <h1 className="shrink-0 text-center font-display text-5xl italic leading-tight text-gold [text-shadow:4px_4px_0_#FF3D8B]">🏆 CHAMPION 🏆</h1>
      <div className="grid min-h-0 flex-1 grid-cols-[1fr_1.25fr_1fr] items-end gap-4 px-2">
        {STEPS.map((s) => {
          const r = racer(order[s.at]);
          if (!r) return <div key={s.at} />;
          return (
            <div key={s.at} className="flex min-w-0 flex-col items-center gap-2">
              <div className={`relative rounded-xl border-4 ${s.tone}`}>
                <Avatar user={r} size={s.photo} />
                {/* The Crown badge, knocked sideways. */}
                {s.at === 0 && <span className="absolute -right-9 -top-[62px] rotate-[17deg] [filter:drop-shadow(4px_4px_0_#FF3D8B)]"><BadgeIcon kind="crown" size={118} /></span>}
              </div>
              {/* Room for two lines on every step, so a long name doesn't lift third above second. */}
              <div className={`flex h-[2.5em] w-full items-end justify-center text-center font-extrabold leading-tight ${s.name}`}><span className="line-clamp-2 max-w-full break-words">{r.name}</span></div>
              <div className={`flex w-full items-center justify-center rounded-t-2xl border-x-4 border-t-4 bg-card ${s.tone} ${s.block}`}><Place n={s.at + 1} className="text-5xl" /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
