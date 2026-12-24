import { describe, expect, it } from "vitest";
import { bracketPages } from "./bracketPages";

const round = (id: string, label: string, n: number) => ({ id, label, heatIds: Array.from({ length: n }, (_, i) => `${id}${i}`) });
const show = (rounds: ReturnType<typeof round>[]) => bracketPages(rounds).map((p) => `${p.short}${p.heatIds ? "" : "?"}`);

describe("bracket pages", () => {
  it("shows the rounds still to come after the ones that are drawn", () => {
    expect(show([round("a", "Round 1", 8)])).toEqual(["Heats", "QFs?", "SFs?", "Final?"]);
    expect(show([round("a", "Round 1", 8), round("b", "Quarter-finals", 4)])).toEqual(["Heats", "QFs", "SFs?", "Final?"]);
  });
  it("stops at the final", () => expect(show([round("a", "Semi-finals", 2), round("b", "Final", 1)])).toEqual(["SFs", "Final"]));
  it("copes with odd numbers of heats", () => {
    expect(show([round("a", "Round 1", 9)])).toEqual(["Heats", "Round 2?", "QFs?", "SFs?", "Final?"]);
    expect(show([round("a", "Quarter-finals", 3)])).toEqual(["QFs", "SFs?", "Final?"]);
  });
  it("is empty before Round 1", () => expect(show([])).toEqual([]));
});
