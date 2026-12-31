// Where everyone finished: by the last round they raced in, then by their place in it, then by time trial.

// Spelled out, not taken from PublicState, because lib/state.ts uses this too.
type Heat = {
  id: string;
  state: string;
  through: number;
  suddenDeath: boolean;
  racers: { id: string }[];
  result: { order: string[] } | null;
};
export type FinishingBoard = {
  rounds: { number: number; heatIds: string[] }[];
  heats: Heat[];
  timeTrial: { rows: { racerId: string; ms: number | null }[] };
};

export type Finishing = {
  /** Best first, only those whose place is settled. */
  ranking: { racerId: string; place: number }[];
  /** `heatId`: the race that knocked them out (or the final). */
  of: Map<string, { place: number; heatId: string }>;
  /** Everyone who raced for a place, sudden death included. */
  total: number;
};

/**
 * A round's places are settled once all its races are approved, because its losers are ranked against
 * each other: place in their race first, so every 3rd is ahead of every 4th, then fastest time trial. The final goes by its own result.
 * Someone put back in by an admin counts from their last round, and so does someone taken out.
 */
export function finishing(board: FinishingBoard): Finishing {
  const heat = (id: string) => board.heats.find((h) => h.id === id);
  const sudden = board.heats.filter((h) => h.suddenDeath);
  const rounds = [sudden, ...board.rounds.map((r) => r.heatIds.map(heat).filter((h): h is Heat => !!h))].filter((r) => r.length);
  const lastRound = new Map<string, number>();
  rounds.forEach((r, i) => r.forEach((h) => h.racers.forEach((x) => lastRound.set(x.id, i))));
  // Through sudden death or straight past it, but Round 1 isn't drawn yet: still in, so ahead of those who are out.
  if (!board.rounds.length) for (const r of board.timeTrial.rows) if (!lastRound.has(r.racerId)) lastRound.set(r.racerId, rounds.length);
  const ms = new Map(board.timeTrial.rows.map((r) => [r.racerId, r.ms ?? Infinity]));
  const time = (id: string) => ms.get(id) ?? Infinity;

  const of: Finishing["of"] = new Map();
  rounds.forEach((races, i) => {
    if (races.some((h) => h.state !== "APPROVED" || !h.result)) return;
    const newest = i === rounds.length - 1;
    const isFinal = races.length === 1 && !races[0].suddenDeath;
    const out = races
      .flatMap((h) => h.result!.order.map((id, at) => ({ id, at, heatId: h.id, through: !isFinal && at < h.through })))
      .filter((x) => lastRound.get(x.id) === i && !(newest && x.through));
    const still = newest ? races.flatMap((h) => h.racers).length - out.length : 0;
    const ahead = [...lastRound.values()].filter((n) => n > i).length + still;
    out
      .sort((a, b) => a.at - b.at || (time(a.id) === time(b.id) ? 0 : time(a.id) - time(b.id)) || a.id.localeCompare(b.id))
      .forEach((x, n) => of.set(x.id, { place: ahead + n + 1, heatId: x.heatId }));
  });
  const ranking = [...of].map(([racerId, { place }]) => ({ racerId, place })).sort((a, b) => a.place - b.place);
  return { ranking, of, total: lastRound.size };
}

/**
 * Out of this year's tournament: beaten in their last race, or left out of the round drawn after it.
 * Known as soon as their race is approved, before the round settles their place. Only the winner survives the final.
 */
export function isOut(board: Pick<FinishingBoard, "rounds" | "heats">, racerId: string): boolean {
  const racesIn = (h: Heat | undefined): h is Heat => !!h?.racers.some((r) => r.id === racerId);
  const rounds = board.rounds.map((r) => r.heatIds.map((id) => board.heats.find((h) => h.id === id)));
  const round = rounds.map((r) => r.some(racesIn)).lastIndexOf(true);
  const last = round >= 0 ? rounds[round].find(racesIn) : board.heats.find((h) => h.suddenDeath && racesIn(h));
  if (!last || last.state !== "APPROVED" || !last.result) return false;
  const at = last.result.order.indexOf(racerId);
  if (round >= 0 && rounds[round].length === 1) return at > 0;
  return at >= last.through || (round >= 0 && round < rounds.length - 1);
}
