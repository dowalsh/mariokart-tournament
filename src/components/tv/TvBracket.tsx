import { SeedTag } from "@/components/Seed";
import { SlotCode } from "@/components/Slots";
import { Avatar } from "@/components/ui";
import { bracketPages, type BracketPage } from "@/lib/bracketPages";
import { raceName } from "@/lib/raceName";
import { finishing, type Finishing } from "@/lib/finishing";
import { ordinal } from "@/lib/format";
import { cameFrom, racesAfter } from "@/lib/progression";
import { shortName } from "@/lib/shortName";
import type { PublicState } from "@/lib/state";

// Each round gets its own colour, so they can be told apart from across the room. Not gold, silver or
// bronze (results only), nor the pink, orange and cyan that mark live races. Heats, quarters, semis.
const TINTS = [
  ["bg-[#3D6BFF]/25", "bg-[#3D6BFF] text-ink"],
  ["bg-[#7B3DFF]/30", "bg-[#7B3DFF] text-ink"],
  ["bg-[#E03DE0]/25", "bg-[#E03DE0] text-bg"],
];
const FINAL = ["bg-go/25", "bg-go text-bg"];
const PLACE = ["text-gold", "text-[#C9C6F0]", "text-orange", "text-muted"]; // finishing places, once a result is approved
const TALL = 4; // more races than this in a round and it takes two columns

/**
 * The whole bracket on one screen, left to right: heats, then each round up to the final.
 * 1st and 2nd go to set races, shown as codes (A1 is the winner of race A) rather than lines. Rounds that
 * aren't published yet fill in with names as results are approved. Finished races show places 1 to 4, with whoever is out greyed out
 * and their final place on the right once the round is finished. Sizes follow the space there is, so nothing is cut off.
 */
export function TvBracket({ board }: { board: PublicState }) {
  const pages = bracketPages(board.rounds);
  if (!pages.length) return <p className="p-6 text-2xl text-muted">The bracket appears once Round 1 is published.</p>;
  const columns = pages.map((p) => {
    const all = Array.from({ length: p.count }, (_, i) => i);
    const half = Math.ceil(p.count / 2);
    return p.count > TALL ? [all.slice(0, half), all.slice(half)] : [all];
  });
  const places = finishing(board).of;
  const wide = columns.flat().length;
  const tallest = Math.max(...columns.flat().map((c) => c.length));
  // Under the round's heading, each race is a heading and 4 names.
  const row = `min(${wide > 3 ? 23 : 34}px, calc((100cqh - ${26 + tallest * 12}px) / ${tallest * 5}))`;
  return (
    <div className="h-full [container-type:size]">
      <div className="flex h-full justify-center gap-3" style={{ fontSize: `calc(${row} * 0.68)`, ["--row" as string]: row }}>
        {pages.map((page, r) => {
          const [panel, band] = r === pages.length - 1 ? FINAL : TINTS[Math.max(0, r + 4 - pages.length)];
          return (
            <section key={page.key} className={`flex min-w-0 flex-col overflow-hidden rounded-xl ${panel}`} style={{ flex: columns[r].length, maxWidth: columns[r].length * 340 }}>
              <h2 className={`flex h-[26px] shrink-0 items-center justify-center whitespace-nowrap font-display text-[15px] italic ${band} ${page.heatIds ? "" : "opacity-60"}`}>
                {(page.short === "Heats" ? "Heats" : page.label).toUpperCase()}
              </h2>
              <div className="flex min-h-0 flex-1 gap-1.5 px-1.5">
                {columns[r].map((list) => (
                  <div key={list[0]} className="flex min-w-0 flex-1 flex-col justify-around">
                    {list.map((i) => <RaceBox key={i} board={board} places={places} page={page} before={pages[r - 1]?.count ?? 0} number={r + 1} i={i} final={r === pages.length - 1} photo={tallest > 4 ? 13 : 18} />)}
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

function RaceBox({ board, places, page, before, number, i, final, photo }: { board: PublicState; places: Finishing["of"]; page: BracketPage; before: number; number: number; i: number; final: boolean; photo: number }) {
  const h = page.heatIds && board.heats.find((x) => x.id === page.heatIds![i]);
  const label = raceName({ number, count: page.count }, i).toUpperCase();
  if (!h)
    return (
      <div className="rounded-lg border-2 border-dashed border-line2 bg-bg/40 px-1.5">
        <Heading label={label} className="text-dim" />
        {racesAfter(board, number - 1, before)[i]?.map((s) => (
          <div key={s.code} className="flex items-center gap-[0.4em] font-bold leading-none" style={{ height: "var(--row)" }}>
            <SlotCode code={s.code} className="text-[0.85em]" />
            {s.racerId && <span className="min-w-0 flex-1 truncate leading-tight">{shortName(board.racers.find((r) => r.id === s.racerId)?.name ?? "?", 14)}</span>}
          </div>
        ))}
      </div>
    );
  const wii = h.wiiSlot === "WII1" || h.wiiSlot === "WII2" ? board.event.wiiNames[h.wiiSlot] : null;
  const done = h.state === "APPROVED";
  const [tag, tone, border] =
    h.state === "LOCKED" ? ["● LIVE", "text-pink animate-pulse", "border-pink"]
    : h.state === "TENTATIVE" ? ["TO CONFIRM", "text-orange", "border-orange"]
    : done ? ["", "", "border-line"]
    : wii ? [wii.toUpperCase(), "text-cyan", "border-cyan"]
    : ["", "", "border-line2"];
  const from = cameFrom(board, number);
  const order = h.result?.order ?? h.racers.map((r) => r.id);
  return (
    <div className={`min-w-0 rounded-lg border-2 bg-card px-1.5 ${border}`}>
      <Heading label={label} className="text-gold" tag={tag} tone={tone} />
      {order.map((id, n) => {
        const racer = board.racers.find((r) => r.id === id);
        const through = done && (final ? n === 0 : n < h.through);
        const out = !final && places.get(id)?.heatId === h.id ? places.get(id)!.place : null;
        return (
          <div key={id} className={`flex items-center gap-[0.4em] leading-none ${!done ? "font-bold" : through ? "font-extrabold" : "font-semibold text-dim"}`} style={{ height: "var(--row)" }}>
            {done && <span className={`w-[0.7em] shrink-0 text-center font-display ${PLACE[n]} ${through ? "" : "opacity-60"}`}>{n + 1}</span>}
            {!done && from.size > 0 && <SlotCode code={from.get(id)?.code ?? "–"} className="text-[0.85em]" />}
            <span className={`shrink-0 ${done && !through ? "opacity-50" : ""}`}><Avatar user={racer} size={photo} /></span>
            <span className={`min-w-0 flex-1 truncate leading-tight ${out ? "text-[0.92em]" : ""}`}>{shortName(racer?.name ?? "?", out ? 12 : done ? 13 : 14)}</span>
            {!done && <SeedTag board={board} id={id} className="text-[0.72em]" />}
            {out && <span className="shrink-0 text-[0.78em] font-extrabold text-muted">{ordinal(out)}</span>}
          </div>
        );
      })}
    </div>
  );
}

function Heading({ label, className, tag, tone }: { label: string; className: string; tag?: string; tone?: string }) {
  return (
    <div className="flex items-center justify-between gap-1 whitespace-nowrap" style={{ height: "var(--row)" }}>
      <span className={`shrink-0 font-display ${className}`}>{label}</span>
      {tag && <span className={`min-w-0 truncate text-[0.72em] font-extrabold tracking-wide ${tone}`}>{tag}</span>}
    </div>
  );
}
