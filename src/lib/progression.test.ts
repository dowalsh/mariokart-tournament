import { expect, it } from "vitest";
import { cameFrom, nextRaces, racesAfter, slotCode } from "./progression";

const show = (n: number) => nextRaces(n).map((r) => r.map(slotCode).join(" "));

it("sends 8 heats to 4 quarter-finals, then semi-finals, then the final", () => {
  expect(show(8)).toEqual(["A1 B2 C1 D2", "A2 B1 C2 D1", "E1 F2 G1 H2", "E2 F1 G2 H1"]);
  expect(show(4)).toEqual(["A1 B2 C1 D2", "A2 B1 C2 D1"]);
  expect(show(2)).toEqual(["A1 A2 B1 B2"]);
  expect(show(1)).toEqual([]);
});

it.each([2, 3, 4, 5, 6, 7, 8])("places everyone once from %i races, evenly, with no immediate rematch", (n) => {
  const races = nextRaces(n);
  const all = races.flat().map(slotCode);
  expect(new Set(all).size).toBe(2 * n);
  expect(races.length).toBe(Math.ceil(n / 2));
  const sizes = races.map((r) => r.length);
  expect(Math.max(...sizes)).toBeLessThanOrEqual(4);
  expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  if (n > 2) for (const r of races) expect(new Set(r.map((s) => s.heat)).size).toBe(r.length);
});

it("fills in names as results are approved", () => {
  const heats = ["a", "b", "c", "d"].map((id, i) => ({ id, state: i < 2 ? "APPROVED" : i === 2 ? "TENTATIVE" : "OPEN", result: i < 3 ? { order: [1, 2, 3, 4].map((n) => id + n) } : null }));
  const board = { rounds: [{ number: 2, heatIds: ["a", "b", "c", "d"] }], heats };
  expect(racesAfter(board, 2, 4)[0].map((s) => [s.code, s.from, s.racerId])).toEqual([["A1", "1st in QF A", "a1"], ["B2", "2nd in QF B", "b2"], ["C1", "1st in QF C", null], ["D2", "2nd in QF D", null]]);
  expect(cameFrom(board, 3).get("a2")).toEqual({ code: "A2", race: 1 });
  expect(cameFrom(board, 3).has("a3")).toBe(false);
  expect(cameFrom(board, 2).size).toBe(0);
});
