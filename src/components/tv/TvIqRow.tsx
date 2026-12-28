import { useEffect, useRef, useState } from "react";
import { KartIqDial } from "@/components/Icons";
import { iqLines } from "@/lib/iqLines";
import type { RacerRow } from "@/lib/racers";

const LEFT = 32, RIGHT = 14, TOP = 9, BOTTOM = 20;

/**
 * One racer's Kart IQ over time, at the end of their row on the TV. Each has its own axis, always 0 to 100 and over
 * the same years as the rest of the race, so the rows can be compared. Fills the space it's given.
 */
export function TvIqRow({ racer, race }: { racer?: RacerRow; race: RacerRow[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [{ W, H }, setSize] = useState({ W: 230, H: 90 });
  useEffect(() => {
    if (!box.current) return;
    const o = new ResizeObserver(([e]) => setSize({ W: Math.round(e.contentRect.width), H: Math.round(e.contentRect.height) }));
    o.observe(box.current);
    return () => o.disconnect();
  }, []);
  const { axis, lines } = iqLines(race);
  const points = lines.find((l) => l.id === racer?.id)?.points ?? [];
  const first = axis[0] ?? 0;
  const at = (year: number | null) => year ?? (axis[axis.length - 2] ?? 0) + 1;
  const span = at(axis[axis.length - 1] ?? null) - first;
  const x = (year: number | null) => LEFT + 12 + (span ? (at(year) - first) / span : 1) * (W - LEFT - RIGHT - 12);
  const y = (iq: number) => TOP + (1 - iq / 100) * (H - TOP - BOTTOM);
  return (
    <div className="flex h-full min-w-0 items-center gap-2">
      <div ref={box} className="h-full min-w-0 flex-1 overflow-hidden">
        {racer && points.length > 0 && (
          <svg width={W} height={H} className="block" role="img" aria-label={`${racer.name}'s Kart IQ over time: ${points.map((p) => `${p.year ?? "now"} ${Math.round(p.kartIq)}`).join(", ")}`}>
            {[0, 100].map((v) => (
              <g key={v}>
                <line x1={LEFT} x2={W} y1={y(v)} y2={y(v)} className="stroke-line2" strokeWidth="1" />
                <text x={LEFT - 6} y={y(v) + 4} textAnchor="end" className="fill-muted text-[12px]">{v}</text>
              </g>
            ))}
            {axis.map((year) => <text key={year ?? "now"} x={x(year)} y={H - 4} textAnchor="middle" className="fill-muted text-[12px] font-bold">{year ? `’${String(year).slice(2)}` : "Now"}</text>)}
            {points.slice(1).map((p, k) => (
              <line key={k} x1={x(points[k].year)} y1={y(points[k].kartIq)} x2={x(p.year)} y2={y(p.kartIq)} className="stroke-cyan" strokeWidth="3" strokeLinecap="round" strokeDasharray={p.raced ? undefined : "2 7"} />
            ))}
            {points.map((p, k) => <circle key={k} cx={x(p.year)} cy={y(p.kartIq)} r="4.5" strokeWidth="2.5" className={`stroke-cyan ${p.raced || p.year === null ? "fill-cyan" : "fill-card"}`} />)}
          </svg>
        )}
      </div>
      <span className="flex w-[72px] shrink-0 justify-center">{racer && <KartIqDial value={racer.kartIq} size={72} />}</span>
    </div>
  );
}
