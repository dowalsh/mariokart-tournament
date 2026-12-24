export type RacerSort = "lastYear" | "kartIq";
type Row = { name: string; lastYear: number | null; kartIqExact: number | null };

/** Best first. Missing values (Off Grid, or new) go last; ties fall back to the other column, then the name. */
export function sortRacers<T extends Row>(rows: T[], by: RacerSort): T[] {
  const place = (a: T, b: T) => (a.lastYear ?? 1e9) - (b.lastYear ?? 1e9);
  const iq = (a: T, b: T) => (b.kartIqExact ?? -1) - (a.kartIqExact ?? -1);
  const [first, second] = by === "lastYear" ? [place, iq] : [iq, place];
  return rows.slice().sort((a, b) => first(a, b) || second(a, b) || a.name.localeCompare(b.name));
}
