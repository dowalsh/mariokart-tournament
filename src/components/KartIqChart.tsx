import { ordinal } from "@/lib/format";
import type { IqPoint } from "@/lib/kartIq";

const W = 330, PLOT = 178, LEFT = 30, RIGHT = 18, BOTTOM = 28;
/** Room above the line for where they finished each year. */
const PLACES = 40;

/**
 * Kart IQ after each tournament, always on the same 0 to 100 scale so racers can be compared.
 * With `results`, where they finished each year sits above its dot, on the same years.
 */
export function KartIqChart({ points, results }: { points: IqPoint[]; results?: { year: number; place: number | null; racers: number }[] }) {
  const top = results ? PLACES : 0;
  const H = PLOT + top, TOP = 22 + top;
  const result = (p: IqPoint) => results?.find((r) => r.year === p.year);
  const last = points.length - 1;
  // Years sit where they fall in time. "Now" goes one step after the latest.
  const at = points.map((p, i) => p.year ?? (points[i - 1]?.year ?? 0) + 1);
  const span = at[last] - at[0];
  const x = (i: number) => LEFT + 14 + (span ? ((at[i] - at[0]) / span) * (W - LEFT - RIGHT - 28) : (W - LEFT - RIGHT - 28) / 2);
  const y = (iq: number) => TOP + (1 - iq / 100) * (H - TOP - BOTTOM);
  const name = (p: IqPoint) => (p.year === null ? "Now" : String(p.year));
  const missed = points.some((p) => !p.raced && p.year !== null);
  return (
    <figure className="rounded-2xl border border-line bg-card px-2 py-3">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full" role="img" aria-label={`${results ? "Places and Kart IQ" : "Kart IQ"} over time: ${points.map((p) => `${name(p)} ${result(p)?.place ? `${ordinal(result(p)!.place!)} of ${result(p)!.racers}, Kart IQ ` : ""}${Math.round(p.kartIq)}${p.raced || p.year === null ? "" : " (didn't race)"}`).join(", ")}`}>
        {points.map((p, i) => {
          const r = result(p);
          if (!r) return null;
          return r.place ? (
            <g key={i}>
              <text x={x(i)} y="15" textAnchor="middle" className={`font-display text-[15px] ${r.place === 1 ? "fill-medal" : "fill-ink"}`}>{ordinal(r.place)}</text>
              <text x={x(i)} y="28" textAnchor="middle" className="fill-muted text-[10px]">of {r.racers}</text>
            </g>
          ) : (
            <text key={i} x={x(i)} y="15" textAnchor="middle" className="fill-muted text-[15px]">–</text>
          );
        })}
        {[0, 50, 100].map((v) => (
          <g key={v}>
            <line x1={LEFT} x2={W - 4} y1={y(v)} y2={y(v)} className="stroke-line" strokeWidth="1" />
            <text x={LEFT - 7} y={y(v) + 4} textAnchor="end" className="fill-muted text-[11px]">{v}</text>
          </g>
        ))}
        {points.slice(1).map((p, i) => (
          <line key={i} x1={x(i)} y1={y(points[i].kartIq)} x2={x(i + 1)} y2={y(p.kartIq)} className="stroke-cyan" strokeWidth="2.5" strokeLinecap="round" strokeDasharray={p.raced ? undefined : "2 6"} />
        ))}
        {points.map((p, i) => {
          // A dip gets its number underneath, clear of the lines on each side.
          const dip = last > 0 && [points[i - 1], points[i + 1]].every((n) => !n || n.kartIq > p.kartIq + 2) && p.kartIq > 14;
          return (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.kartIq)} r="5" className={p.raced || p.year === null ? "fill-cyan stroke-card" : "fill-card stroke-cyan"} strokeWidth="2" />
              <text x={x(i)} y={y(p.kartIq) + (dip ? 21 : -11)} textAnchor="middle" strokeWidth="5" paintOrder="stroke" className={`stroke-card font-extrabold ${i === last ? "fill-ink text-[15px]" : "fill-muted text-[12px]"}`}>{Math.round(p.kartIq)}</text>
              <text x={x(i)} y={H - 7} textAnchor="middle" className={`text-[11px] ${i === last ? "fill-ink font-bold" : "fill-muted"}`}>{name(p)}</text>
            </g>
          );
        })}
      </svg>
      {(missed || last === 0) && (
        <figcaption className="px-2 pt-1 text-xs text-muted">{last === 0 ? "One tournament so far. The line starts after the next one." : "Hollow dot: didn't race that year."}</figcaption>
      )}
    </figure>
  );
}
