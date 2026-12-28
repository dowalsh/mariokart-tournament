import { expect, it } from "vitest";
import { cameFrom, drawNext, rematches } from "./progression";

const mix = <T,>(xs: T[]) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const field = (races: number) => Array.from({ length: races }, (_, h) => [1, 2, 3, 4].map((p) => `${h}-${p}`));
const firsts = (race: string[], orders: string[][]) => race.filter((id) => orders.some((o) => o[0] === id)).length;

it("gives every quarter-final two winners and two seconds, with no rematches", () => {
  const heats = field(8);
  const seen = new Set<string>();
  for (let i = 0; i < 100; i++) {
    const qfs = drawNext(heats, heats, mix);
    expect(qfs.map((r) => [r.length, firsts(r, heats)])).toEqual(Array(4).fill([4, 2]));
    expect(new Set(qfs.flat()).size).toBe(16);
    expect(qfs.flatMap((r) => rematches(r, heats))).toEqual([]);
    seen.add(qfs.find((r) => r.includes("0-1"))!.slice().sort().join());
  }
  expect(seen.size).toBeGreaterThan(30); // nobody can guess who they'll get
});

it("always keeps the semi-finals two and two, with no rematches most nights", () => {
  let clean = 0;
  for (let i = 0; i < 200; i++) {
    const heats = field(8);
    const qfs = drawNext(heats, heats, mix).map(mix);
    const sfs = drawNext(qfs, [...heats, ...qfs], mix);
    expect(sfs.map((r) => [r.length, firsts(r, qfs)])).toEqual([[4, 2], [4, 2]]);
    if (!sfs.some((r) => rematches(r, [...heats, ...qfs]).length)) clean++;
  }
  expect(clean).toBeGreaterThan(100); // about 7 in 10
});

it.each([2, 3, 5, 6, 7])("copes with %i races", (n) => {
  const heats = field(n);
  const next = drawNext(heats, heats, mix);
  expect(next.length).toBe(Math.ceil(n / 2));
  expect(new Set(next.flat()).size).toBe(2 * n);
  for (const r of next) expect(r.length === 4 || r.length === 3).toBe(true);
  if (n > 2) expect(next.flatMap((r) => rematches(r, heats))).toEqual([]);
});

it("says how each racer came through", () => {
  const heats = [{ id: "a", state: "APPROVED", result: { order: ["x", "y", "z"] } }, { id: "b", state: "TENTATIVE", result: { order: ["p", "q"] } }];
  const board = { rounds: [{ number: 1, heatIds: ["a", "b"] }], heats };
  expect([...cameFrom(board, 2)]).toEqual([["x", "A1"], ["y", "A2"]]);
  expect(cameFrom(board, 1).size).toBe(0);
});
