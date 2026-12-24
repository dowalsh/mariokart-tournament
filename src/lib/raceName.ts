// What each race is called: Heat A, QF B, SF A, Final, Sudden death B. Letters go in heat number order
// within the round, so nothing extra is stored and the numbers still decide the running order.

const letter = (i: number) => String.fromCharCode(65 + i);

/** The name of the race at position `i` (from 0) in a round of `count` races. Round 0 is sudden death. */
export function raceName(round: { number: number; count: number }, i: number): string {
  if (round.number === 0) return round.count > 1 ? `Sudden death ${letter(i)}` : "Sudden death";
  if (round.count === 1) return "Final";
  if (round.count === 2) return `SF ${letter(i)}`;
  if (round.count <= 4) return `QF ${letter(i)}`;
  return `${round.number > 1 ? `Round ${round.number} heat` : "Heat"} ${letter(i)}`;
}

/** Heat id to name, for every race in a round. */
export function raceNames(round: { number: number; heats: { id: string; number: number }[] }): Map<string, string> {
  const sorted = round.heats.slice().sort((a, b) => a.number - b.number);
  return new Map(sorted.map((h, i) => [h.id, raceName({ number: round.number, count: sorted.length }, i)]));
}

/** A label saved with the race. Sudden death used to be saved with numbers. */
export const savedName = (label: string | null) =>
  label?.replace(/^Sudden death (\d+)$/, (_, n) => `Sudden death ${letter(Number(n) - 1)}`) ?? "Custom race";

/** The small line over a race's name, such as ROUND 1 · WII 1. The final doesn't say FINAL twice. */
export const raceKicker = (heat: { label: string; roundLabel: string }, wii?: string | null) =>
  [heat.roundLabel !== heat.label && heat.roundLabel, wii].filter(Boolean).join(" · ").toUpperCase();

/** What a round of this many heats is called. */
export function roundLabel(heatCount: number, number: number) {
  if (heatCount === 1) return "Final";
  if (heatCount === 2) return "Semi-finals";
  if (heatCount <= 4) return "Quarter-finals";
  return `Round ${number}`;
}
