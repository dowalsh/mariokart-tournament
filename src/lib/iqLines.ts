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
