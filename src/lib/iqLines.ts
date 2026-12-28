import type { IqPoint } from "./kartIq";

export type IqLine = { id: string; points: IqPoint[] };

/**
 * Several racers' Kart IQ on one time axis. If an admin has set anyone's number since the last tournament there's a
 * "Now" at the end, and everyone else's line carries on level to it, so all the lines finish together.
 * Racers with no past results have no line.
 */
export function iqLines(racers: { id: string; history: IqPoint[] }[]): { axis: (number | null)[]; lines: IqLine[] } {
  const raced = racers.filter((r) => r.history.length);
  const points = raced.flatMap((r) => r.history);
  const now = points.some((p) => p.year === null);
  const years = [...new Set(points.flatMap((p) => (p.year === null ? [] : [p.year])))].sort((a, b) => a - b);
  return {
    axis: now ? [...years, null] : years,
    lines: raced.map(({ id, history }) => {
      const last = history[history.length - 1];
      return { id, points: now && last.year !== null ? [...history, { year: null, kartIq: last.kartIq, raced: false }] : history };
    }),
  };
}

/** Moves label heights apart so none overlap, keeping their order and staying between top and bottom. */
export function spread(ys: number[], gap: number, top: number, bottom: number): number[] {
  const order = ys.map((_, i) => i).sort((a, b) => ys[a] - ys[b]);
  const out = ys.slice();
  order.forEach((i, k) => { out[i] = Math.max(ys[i], k ? out[order[k - 1]] + gap : top); });
  // Anything pushed past the bottom goes back up, taking the ones above it along.
  order.slice().reverse().forEach((i, k, rev) => { out[i] = Math.min(out[i], k ? out[rev[k - 1]] - gap : bottom); });
  return out;
}
