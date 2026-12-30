export type RacerSort = "name" | "appearances" | "lastYear" | "kartIq";
type Row = { name: string; lastYear: number | null; kartIqExact: number | null; appearances: number };

// A test run's "T: Name" sorts under the name.
const byName = (a: { name: string }, b: { name: string }) => a.name.replace(/^T: /, "").localeCompare(b.name.replace(/^T: /, ""), "en-IE");

/** Best first, or A to Z. Missing values (Off Grid, or new) go last; ties fall back to Kart IQ (or last year, when it's Kart IQ that's tied), then the name. */
export function sortRacers<T extends Row>(rows: T[], by: RacerSort): T[] {
  if (by === "name") return rows.slice().sort(byName);
  const place = (a: T, b: T) => (a.lastYear ?? 1e9) - (b.lastYear ?? 1e9);
  const iq = (a: T, b: T) => (b.kartIqExact ?? -1) - (a.kartIqExact ?? -1);
  const times = (a: T, b: T) => b.appearances - a.appearances;
  const [first, second] = by === "lastYear" ? [place, iq] : by === "appearances" ? [times, iq] : [iq, place];
  return rows.slice().sort((a, b) => first(a, b) || second(a, b) || byName(a, b));
}

/** Each racer's place by Kart IQ, by id. The same score on screen shares a place; new racers have none. */
export function kartIqRanks(rows: { id: string; kartIq: number | null }[]): Map<string, number> {
  const scores = rows.flatMap((r) => (r.kartIq === null ? [] : [{ id: r.id, iq: r.kartIq }]));
  return new Map(scores.map((r) => [r.id, 1 + scores.filter((x) => x.iq > r.iq).length]));
}
