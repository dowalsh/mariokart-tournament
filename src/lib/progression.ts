// Who goes where after Round 1. The bracket is fixed: 1st and 2nd in a race always go to set races in the next
// round, so everyone knows their path. "A1" is the winner of race A, "B2" is second in race B.
import { raceName } from "./raceName";

/** `heat`: the race's position in its round, from 0. */
export type Slot = { heat: number; place: 1 | 2 };
export type RaceSlot = Slot & { code: string; from: string; racerId: string | null };

/**
 * The next round, given how many races this one has: which finishers go into each race.
 * Four races feed two: A1 B2 C1 D2 and A2 B1 C2 D1, then the same for E to H. When the races don't come in
 * fours, winners are dealt out in turn and seconds one race further on, which keeps the sizes within one of
 * each other. Either way the two from one race are kept apart until they have to meet.
 */
export function nextRaces(count: number): Slot[][] {
  if (count < 2) return [];
  const races: Slot[][] = Array.from({ length: Math.ceil(count / 2) }, () => []);
  for (let heat = 0; heat < count; heat++) {
    const inFours = count % 4 === 0;
    const first = inFours ? 2 * Math.floor(heat / 4) + (heat % 2) : heat % races.length;
    const second = inFours ? first ^ 1 : (heat + 1) % races.length;
    races[first].push({ heat, place: 1 });
    races[second].push({ heat, place: 2 });
  }
  return races;
}

export const slotCode = (s: Slot) => `${String.fromCharCode(65 + s.heat)}${s.place}`;

type Board = {
  rounds: { number: number; heatIds: string[] }[];
  heats: { id: string; state: string; result: { order: string[] } | null }[];
};

/** The races after round `number`, with the names of whoever has already earned their place. `count`: races in round `number`. */
export function racesAfter(board: Board, number: number, count: number): RaceSlot[][] {
  const round = board.rounds.find((r) => r.number === number);
  return nextRaces(count).map((race) =>
    race.map((s) => {
      const h = round && board.heats.find((x) => x.id === round.heatIds[s.heat]);
      return {
        ...s,
        code: slotCode(s),
        from: `${s.place === 1 ? "1st" : "2nd"} in ${raceName({ number, count }, s.heat)}`,
        racerId: h?.state === "APPROVED" ? h.result?.order[s.place - 1] ?? null : null,
      };
    }),
  );
}

/** How everyone earned their place in round `number`: racer id to code, and the race (from 0) the bracket puts them in. */
export function cameFrom(board: Board, number: number): Map<string, { code: string; race: number }> {
  const before = board.rounds.find((r) => r.number === number - 1);
  if (number < 2 || !before) return new Map();
  return new Map(
    racesAfter(board, number - 1, before.heatIds.length).flatMap((race, i) =>
      race.flatMap((s) => (s.racerId ? [[s.racerId, { code: s.code, race: i }] as const] : [])),
    ),
  );
}
