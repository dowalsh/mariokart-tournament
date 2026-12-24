import { describe, expect, it } from "vitest";
import { raceKicker, raceName, raceNames, savedName } from "./raceName";

describe("race names", () => {
  const all = (number: number, count: number) => Array.from({ length: count }, (_, i) => raceName({ number, count }, i));
  it("letters each stage, and leaves a race on its own without one", () => {
    expect(all(1, 8)).toEqual(["A", "B", "C", "D", "E", "F", "G", "H"].map((l) => `Heat ${l}`));
    expect(all(2, 4)).toEqual(["QF A", "QF B", "QF C", "QF D"]);
    expect(all(3, 2)).toEqual(["SF A", "SF B"]);
    expect(all(4, 1)).toEqual(["Final"]);
    expect(all(0, 2)).toEqual(["Sudden death A", "Sudden death B"]);
    expect(all(0, 1)).toEqual(["Sudden death"]);
  });
  it("tells a big second round from the first", () => expect(all(2, 5)[0]).toBe("Round 2 heat A"));
  it("follows heat numbers, whatever they start at or skip", () => {
    const names = raceNames({ number: 2, heats: [{ id: "c", number: 13 }, { id: "a", number: 9 }, { id: "b", number: 10 }] });
    expect(["a", "b", "c"].map((id) => names.get(id))).toEqual(["QF A", "QF B", "QF C"]);
  });
  it("turns saved numbers into letters and leaves custom names alone", () => {
    expect(["Sudden death 2", "Sudden death B", "Sudden death", "Tie-breaker 2", null].map(savedName)).toEqual(["Sudden death B", "Sudden death B", "Sudden death", "Tie-breaker 2", "Custom race"]);
  });
  it("says Final once", () => {
    expect(raceKicker({ label: "Final", roundLabel: "Final" }, "Wii 1")).toBe("WII 1");
    expect(raceKicker({ label: "QF A", roundLabel: "Quarter-finals" }, "Wii 1")).toBe("QUARTER-FINALS · WII 1");
  });
});
