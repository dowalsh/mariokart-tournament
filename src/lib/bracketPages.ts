// The pages of the phone bracket: one for each round that's published, then the ones still to come.
import { roundLabel } from "./raceName";
import type { PublicState } from "./state";

type Round = Pick<PublicState["rounds"][number], "id" | "label" | "heatIds">;
export type BracketPage = { key: string; label: string; short: string; heatIds: string[] | null; count: number };

const SHORT: Record<string, string> = { "Quarter-finals": "QFs", "Semi-finals": "SFs", "Round 1": "Heats" };
const page = (key: string, label: string, heatIds: string[] | null, count: number): BracketPage => ({ key, label, short: SHORT[label] ?? label, heatIds, count });

/** Top 2 go through from each race, 4 to a race, so every round has half the races of the one before. */
export function bracketPages(rounds: Round[]): BracketPage[] {
  const pages = rounds.map((r) => page(r.id, r.label, r.heatIds, r.heatIds.length));
  if (!rounds.length) return pages;
  let n = rounds[rounds.length - 1].heatIds.length;
  for (let number = rounds.length + 1; n > 1; number++) {
    n = Math.ceil(n / 2);
    pages.push(page(`next-${number}`, roundLabel(n, number), null, n));
  }
  return pages;
}
