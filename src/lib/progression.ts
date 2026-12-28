// The rounds after Round 1. Each race gets two winners and two seconds from the round before, drawn at random so
// nobody can tell where they'll land, with as few people as possible meeting someone they've already raced.

/** Pairs in this race who have raced each other before. */
export function rematches(race: string[], earlier: string[][]): [string, string][] {
  return race.flatMap((a, i) => race.slice(i + 1).filter((b) => earlier.some((r) => r.includes(a) && r.includes(b))).map((b): [string, string] => [a, b]));
}

/**
 * `orders`: the last round's results. `earlier`: who was in every race so far, the last round included.
 * With an odd number of races two of the new ones have 3 people, one short of a winner and one short of a second.
 * Quarter-finals can always avoid rematches. Semi-finals sometimes can't without breaking the two and two.
 */
export function drawNext(orders: string[][], earlier: string[][], shuffle: (xs: string[]) => string[]): string[][] {
  const count = Math.ceil(orders.length / 2);
  let best: string[][] = [];
  let fewest = Infinity;
  // Random draws until one has no rematches, or the best of plenty: there are only 18 ways to split a semi-final.
  for (let i = 0; i < 2000 && fewest > 0; i++) {
    const races: string[][] = Array.from({ length: count }, () => []);
    shuffle(orders.map((o) => o[0])).forEach((id, n) => races[n % count].push(id));
    shuffle(orders.map((o) => o[1])).forEach((id, n) => races[count - 1 - (n % count)].push(id));
    const n = races.reduce((s, r) => s + rematches(r, earlier).length, 0);
    if (n < fewest) [best, fewest] = [races, n];
  }
  return best;
}

type Board = {
  rounds: { number: number; heatIds: string[] }[];
  heats: { id: string; state: string; result: { order: string[] } | null }[];
};

/** How everyone got into round `number`, for admins: A1 won race A in the round before, B2 was second in race B. */
export function cameFrom(board: Board, number: number): Map<string, string> {
  const before = number > 1 ? board.rounds.find((r) => r.number === number - 1) : undefined;
  return new Map(
    (before?.heatIds ?? []).flatMap((id, i) => {
      const h = board.heats.find((x) => x.id === id);
      return h?.state === "APPROVED" ? (h.result?.order ?? []).slice(0, 2).map((r, at) => [r, `${String.fromCharCode(65 + i)}${at + 1}`] as const) : [];
    }),
  );
}
