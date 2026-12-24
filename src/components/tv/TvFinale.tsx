import { BadgeIcon } from "@/components/Icons";
import { Avatar, Place } from "@/components/ui";
import type { PublicState } from "@/lib/state";

// Second on the left, then the champion, third and fourth, each a step lower. Fourth has no medal colour.
const STEPS = [
  { at: 1, photo: 126, block: "h-[70px]", tone: "border-[#C9C6F0]", name: "text-2xl" },
  { at: 0, photo: 158, block: "h-[92px]", tone: "border-gold", name: "text-3xl" },
  { at: 2, photo: 126, block: "h-[52px]", tone: "border-orange", name: "text-2xl" },
  { at: 3, photo: 104, block: "h-[36px]", tone: "border-line2", name: "text-xl" },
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
      <h1 className="shrink-0 text-center font-display text-5xl italic leading-tight text-gold [text-shadow:4px_4px_0_#FF3D8B]">🏆 FINAL RESULTS 🏆</h1>
      <div className="grid min-h-0 flex-1 items-end gap-3 px-2" style={{ gridTemplateColumns: order.length > 3 ? "1fr 1.25fr 1fr 0.9fr" : "1fr 1.25fr 1fr" }}>
        {STEPS.map((s) => {
          const r = racer(order[s.at]);
          if (!r) return s.at === 3 ? null : <div key={s.at} />;
          return (
            <div key={s.at} className="flex min-w-0 flex-col items-center gap-2">
              <div className={`relative rounded-xl border-4 ${s.tone}`}>
                <Avatar user={r} size={s.photo} />
                {/* The Crown badge, knocked sideways. */}
                {s.at === 0 && <span className="absolute -right-8 -top-[52px] rotate-[17deg] [filter:drop-shadow(4px_4px_0_#FF3D8B)]"><BadgeIcon kind="crown" size={98} /></span>}
              </div>
              <div className={`w-full truncate text-center font-extrabold leading-tight ${s.name}`}>{r.name}</div>
              <div className={`flex w-full items-center justify-center rounded-t-2xl border-x-4 border-t-4 bg-card ${s.tone} ${s.block}`}><Place n={s.at + 1} className={s.at === 3 ? "text-2xl" : "text-4xl"} /></div>
            </div>
          );
        })}
      </div>
      {board.improved && (board.improved.most || board.improved.least) && (
        <div className="mt-7 grid shrink-0 grid-cols-2 gap-4 px-2">
          <Improved board={board} kind="improved" title="MOST IMPROVED" of={board.improved.most} />
          <Improved board={board} kind="unimproved" title="MOST UNIMPROVED" of={board.improved.least} />
        </div>
      )}
    </div>
  );
}

/** This year's biggest move in Kart IQ, up or down, with the same icon as the badge. */
function Improved({ board, kind, title, of }: { board: PublicState; kind: "improved" | "unimproved"; title: string; of: { racerIds: string[]; by: number } | null }) {
  if (!of) return <div />;
  const racers = of.racerIds.map((id) => board.racers.find((r) => r.id === id));
  return (
    <div className="flex h-[88px] min-w-0 items-center gap-3 rounded-2xl border-2 border-line bg-card px-3">
      <BadgeIcon kind={kind} size={54} />
      <Avatar user={racers[0]} size={50} />
      <div className="min-w-0">
        <div className="text-[13px] font-extrabold tracking-[0.12em] text-cyan">{title}</div>
        <div className="truncate text-2xl font-extrabold leading-tight">{racers.map((r) => r?.name ?? "?").join(" & ")}</div>
        <div className="text-sm font-bold text-muted">Kart IQ <b className={kind === "improved" ? "text-go" : "text-pink"}>{of.by > 0 ? "+" : "−"}{Math.abs(of.by)}</b></div>
      </div>
    </div>
  );
}
