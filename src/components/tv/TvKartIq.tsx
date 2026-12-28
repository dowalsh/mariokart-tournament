import { useEffect, useRef, useState } from "react";
import { iqLines, spread } from "@/lib/iqLines";
import type { RacerRow } from "@/lib/racers";

/** One colour per racer in a race (4 at most), told apart by colour-blind viewers too. Not the medal colours. */
const COLORS = ["#3DE0FF", "#FF3D8B", "#A98BFF", "#FF9A55"];
export const iqColor = (racerIds: string[], id: string) => COLORS[racerIds.indexOf(id) % COLORS.length];

const LEFT = 36, RIGHT = 250, TOP = 10, BOTTOM = 24, LABEL = 24;

/** SVG text can't shorten itself. */
const fit = (name: string) => (name.length > 18 ? `${name.slice(0, 17).trimEnd()}…` : name);

/**
 * Kart IQ over time for everyone in a race, on one 0 to 100 scale. It fills the space it's given, with the writing always the same size.
 * `racerIds` in the race's own order, so colours stay put as odds move.
 */
export function TvKartIq({ racerIds, racers }: { racerIds: string[]; racers: RacerRow[] }) {
  const inRace = racerIds.flatMap((id) => racers.find((r) => r.id === id) ?? []);
  const { axis, lines } = iqLines(inRace);
  const box = useRef<HTMLDivElement>(null);
  const [{ W, H }, setSize] = useState({ W: 860, H: 160 });
  const any = lines.length > 0;
  useEffect(() => {
    if (!box.current) return;
    const o = new ResizeObserver(([e]) => setSize({ W: Math.round(e.contentRect.width), H: Math.round(e.contentRect.height) }));
    o.observe(box.current);
    return () => o.disconnect();
  }, [any]);
  if (!any) return null;
  // Years sit where they fall in time. "Now" goes one step after the latest.
  const first = axis[0] ?? 0;
  const at = (year: number | null) => year ?? (axis[axis.length - 2] ?? 0) + 1;
  const span = at(axis[axis.length - 1]) - first;
  const x = (year: number | null) => LEFT + 20 + (span ? (at(year) - first) / span : 1) * (W - LEFT - RIGHT - 20);
  const y = (iq: number) => TOP + (1 - iq / 100) * (H - TOP - BOTTOM);
  const ends = lines.map((l) => l.points[l.points.length - 1]);
  const labels = spread(ends.map((p) => y(p.kartIq)), LABEL, TOP, H - 9);
  const who = (id: string) => inRace.find((r) => r.id === id)!;
  const missed = lines.some((l) => l.points.some((p) => !p.raced && p.year !== null));
  return (
    <figure className="flex min-h-0 flex-1 flex-col rounded-2xl border-2 border-line bg-panel px-3 py-2">
      <figcaption className="flex shrink-0 items-baseline justify-between">
        <span className="text-[15px] font-extrabold tracking-[0.12em] text-cyan">KART IQ OVER TIME</span>
        {missed && <span className="text-sm text-muted">Hollow dot: didn&apos;t race that year</span>}
      </figcaption>
      <div ref={box} className="min-h-0 flex-1 overflow-hidden">
      <svg width={W} height={H} className="block" role="img" aria-label={`Kart IQ over time. ${lines.map((l, i) => `${who(l.id).name}: ${Math.round(ends[i].kartIq)} now`).join(", ")}`}>
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - RIGHT + 8} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth="1.5" />
            <text x={LEFT - 8} y={y(v) + 4} textAnchor="end" className="fill-muted text-[13px]">{v}</text>
          </g>
        ))}
        {axis.map((year) => (
          <text key={year ?? "now"} x={x(year)} y={H - 4} textAnchor="middle" className="fill-muted text-[14px] font-bold">{year ?? "Now"}</text>
        ))}
        {lines.map((l, i) => {
          const color = iqColor(racerIds, l.id);
          const end = ends[i];
          return (
            <g key={l.id} stroke={color}>
              {l.points.slice(1).map((p, k) => (
                <line key={k} x1={x(l.points[k].year)} y1={y(l.points[k].kartIq)} x2={x(p.year)} y2={y(p.kartIq)} strokeWidth="3" strokeLinecap="round" strokeDasharray={p.raced ? undefined : "2 7"} />
              ))}
              {l.points.map((p, k) => (
                <circle key={k} cx={x(p.year)} cy={y(p.kartIq)} r="5" strokeWidth="2.5" fill={p.raced || p.year === null ? color : "#14143A"} />
              ))}
              <line x1={x(end.year) + 9} y1={y(end.kartIq)} x2={W - RIGHT + 24} y2={labels[i]} strokeWidth="2" opacity="0.7" />
              <text x={W - RIGHT + 31} y={labels[i] + 6.5} stroke="none" className="fill-ink text-[19px] font-extrabold">
                <tspan className="font-display">{Math.round(end.kartIq)}</tspan>
                <tspan dx="8">{fit(who(l.id).name)}</tspan>
              </text>
            </g>
          );
        })}
      </svg>
      </div>
    </figure>
  );
}
