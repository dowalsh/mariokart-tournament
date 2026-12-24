import { Fragment } from "react";
import { Avatar } from "@/components/ui";
import { bracketPages, type BracketPage } from "@/lib/bracketPages";
import { raceName } from "@/lib/raceName";
import { shortName } from "@/lib/shortName";
import type { PublicState } from "@/lib/state";

const TALL = 4; // more races than this in a round and it takes two columns

/**
 * The whole bracket on one screen, left to right: heats, then each round up to the final.
 * No lines between races, because who meets who next depends on seeding. Rounds that aren't
 * drawn yet are greyed out. Sizes follow the space there is, so nothing is cut off.
 */
export function TvBracket({ board }: { board: PublicState }) {
  const pages = bracketPages(board.rounds);
  if (!pages.length) return <p className="p-6 text-2xl text-muted">The bracket appears once Round 1 is published.</p>;
  const columns = pages.map((p) => {
    const all = Array.from({ length: p.count }, (_, i) => i);
    const half = Math.ceil(p.count / 2);
    return p.count > TALL ? [all.slice(0, half), all.slice(half)] : [all];
  });
  const wide = columns.flat().length;
  const tallest = Math.max(...columns.flat().map((c) => c.length));
  // Each race is a heading and 4 names.
  const row = `min(${wide > 3 ? 24 : 34}px, calc((100cqh - ${tallest * 18}px) / ${tallest * 5}))`;
  return (
    <div className="h-full [container-type:size]">
      <div className="flex h-full justify-center" style={{ fontSize: `calc(${row} * 0.7)`, ["--row" as string]: row }}>
        {pages.map((page, r) => (
          <Fragment key={page.key}>
            {r > 0 && (
              <svg aria-hidden viewBox="0 0 10 20" className="w-4 shrink-0 self-center px-[3px]"><path d="M1 1l8 9-8 9" fill="none" className="stroke-line2" strokeWidth="3" /></svg>
            )}
            <div className="flex min-w-0 gap-2" style={{ flex: columns[r].length, maxWidth: columns[r].length * 340 }}>
              {columns[r].map((list) => (
                <div key={list[0]} className="flex min-w-0 flex-1 flex-col justify-around">
                  {list.map((i) => <RaceBox key={i} board={board} page={page} number={r + 1} i={i} final={r === pages.length - 1} photo={tallest > 4 ? 13 : 18} />)}
                </div>
              ))}
            </div>
          </Fragment>
        ))}
      </div>
    </div>
  );
}

function RaceBox({ board, page, number, i, final, photo }: { board: PublicState; page: BracketPage; number: number; i: number; final: boolean; photo: number }) {
  const h = page.heatIds && board.heats.find((x) => x.id === page.heatIds![i]);
  const label = raceName({ number, count: page.count }, i).toUpperCase();
  if (!h)
    return (
      <div className="rounded-lg border-2 border-dashed border-line px-1.5 opacity-60">
        <Heading label={label} className="text-dim" />
        {[0, 1, 2, 3].map((n) => (
          <div key={n} className="flex items-center" style={{ height: "var(--row)" }}><div className="h-1/2 w-full rounded bg-line/50" /></div>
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
  const order = h.result?.order ?? h.racers.map((r) => r.id);
  return (
    <div className={`min-w-0 rounded-lg border-2 bg-card px-1.5 ${border}`}>
      <Heading label={label} className="text-gold" tag={tag} tone={tone} />
      {order.map((id, n) => {
        const racer = board.racers.find((r) => r.id === id);
        const through = done && (final ? n === 0 : n < h.through);
        return (
          <div key={id} className={`flex items-center gap-[0.4em] leading-none ${!done ? "font-bold" : through ? "font-extrabold" : "font-semibold text-dim"}`} style={{ height: "var(--row)" }}>
            <span className={`shrink-0 ${done && !through ? "opacity-50" : ""}`}><Avatar user={racer} size={photo} /></span>
            <span className="min-w-0 flex-1 truncate leading-tight">{shortName(racer?.name ?? "?", through ? 12 : 15)}</span>
            {through && <span className="shrink-0 font-display text-go">{final ? "🏆" : "✓"}</span>}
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
