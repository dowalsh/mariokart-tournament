import { Avatar } from "@/components/ui";
import { bracketPages, type BracketPage } from "@/lib/bracketPages";
import { raceName } from "@/lib/raceName";
import { shortName } from "@/lib/shortName";
import type { PublicState } from "@/lib/state";

type Side = "left" | "right";
type Race = { round: number; i: number };

/**
 * The whole bracket on one screen: the heats at both edges, closing in on the final in the middle.
 * Rounds that aren't drawn yet are greyed out. Sizes follow the space there is, so nothing is cut off.
 */
export function TvBracket({ board }: { board: PublicState }) {
  const pages = bracketPages(board.rounds);
  if (!pages.length) return <p className="p-6 text-2xl text-muted">The bracket appears once Round 1 is published.</p>;
  const final = pages.length - 1;
  // Two races feed each one in the next round, in order.
  const into = (round: number, i: number) => Math.min(Math.floor(i / 2), pages[round + 1].count - 1);
  const sideOf = (round: number, i: number): Side => (i < Math.ceil(pages[round].count / 2) ? "left" : "right");
  // With four rounds or more the semi-finals share the middle column with the final, to leave room for names.
  const stacked = pages.length >= 4;
  const outer = pages.slice(0, stacked ? final - 1 : final).map((p, round) => ({
    round,
    left: races(p, round).filter((r) => sideOf(round, r.i) === "left"),
    right: races(p, round).filter((r) => sideOf(round, r.i) === "right"),
  }));
  const middle: Race[] = stacked
    ? [{ round: final - 1, i: 0 }, { round: final, i: 0 }, ...(pages[final - 1].count > 1 ? [{ round: final - 1, i: 1 }] : [])]
    : [{ round: final, i: 0 }];
  const tallest = Math.max(middle.length, ...outer.flatMap((c) => [c.left.length, c.right.length]));
  // Each race is a heading and 4 names.
  const row = `min(${outer.length > 1 ? 24 : 34}px, calc((100cqh - ${tallest * 18}px) / ${tallest * 5}))`;

  const column = (list: Race[], key: string) => (
    <div key={key} className="flex min-w-0 max-w-[340px] flex-1 flex-col justify-around">
      {list.map((r) => <RaceBox key={r.i + "-" + r.round} board={board} page={pages[r.round]} number={r.round + 1} i={r.i} final={r.round === final} photo={tallest > 4 ? 13 : 18} />)}
    </div>
  );
  // Lines from each race to the one it feeds. Left out where the numbers don't pair off evenly.
  const lines = (round: number, side: Side) => {
    const from = outer[round][side];
    const inMiddle = round === outer.length - 1;
    const to = inMiddle ? middle : outer[round + 1][side];
    const even = pages[round].count === 2 * pages[round + 1].count;
    const y = (n: number, of: number) => ((n + 0.5) / of) * 100;
    return (
      <svg key={`${side}${round}`} aria-hidden viewBox="0 0 10 100" preserveAspectRatio="none" className={`h-full w-3 shrink-0 ${side === "right" ? "-scale-x-100" : ""}`}>
        {even && from.map((r, n) => {
          const at = to.findIndex((t) => t.round === round + 1 && t.i === into(round, r.i));
          return <path key={r.i} d={`M0 ${y(n, from.length)}H5V${y(at, to.length)}H10`} fill="none" className="stroke-line2" strokeWidth="2" vectorEffect="non-scaling-stroke" />;
        })}
      </svg>
    );
  };

  return (
    <div className="h-full [container-type:size]">
      <div className="flex h-full justify-center" style={{ fontSize: `calc(${row} * 0.7)`, ["--row" as string]: row }}>
        {outer.flatMap((c) => [column(c.left, `l${c.round}`), lines(c.round, "left")])}
        {column(middle, "middle")}
        {outer.slice().reverse().flatMap((c) => [lines(c.round, "right"), column(c.right, `r${c.round}`)])}
      </div>
    </div>
  );
}

const races = (page: BracketPage, round: number): Race[] => Array.from({ length: page.count }, (_, i) => ({ round, i }));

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
