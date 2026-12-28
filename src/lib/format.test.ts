import { describe, expect, it } from "vitest";
import { byPlace, euro, lineLabel } from "./format";

it("byPlace: the final and custom races, not races people go through from", () => {
  for (const race of ["Final", "Tie-breaker", "Dads' Cup", "Heat of the night"]) expect(byPlace(race)).toBe(true);
  for (const race of ["Heat A", "Round 2 heat C", "QF A", "SF B", "Sudden death", "Sudden death B", undefined]) expect(byPlace(race)).toBe(false);
});

describe("euro", () => {
  it("shows exact cents by default", () => expect([euro(62810), euro(-94), euro(500, { whole: true })]).toEqual(["€628.10", "−€0.94", "€5"]));
  it("rounds totals to one decimal place", () => {
    expect([62810, 62814, 62815, 62896, 125000, 0, 996].map((c) => euro(c, { total: true }))).toEqual(["€628.1", "€628.1", "€628.2", "€629", "€1,250", "€0", "€10"]);
    expect([euro(1234, { total: true, sign: true }), euro(-1234, { total: true }), euro(-3, { total: true })]).toEqual(["+€12.3", "−€12.3", "€0"]);
  });
});

describe("lineLabel", () => {
  const names = (race?: string) => (["WIN", "PROGRESS", "ELIMINATED"] as const).map((l) => lineLabel(l, race));
  it("names the final's bets by finishing place", () => expect(names("Final")).toEqual(["1st", "1st/2nd", "3rd/4th"]));
  it("does the same for custom races", () => expect(names("Tie-breaker")).toEqual(["1st", "1st/2nd", "3rd/4th"]));
  it("says 3rd when there are only 3 racers", () => expect(lineLabel("ELIMINATED", "Tie-breaker", 3)).toBe("3rd"));
  it("keeps Win, Progress and Eliminated everywhere else", () => {
    for (const race of ["Heat A", "SF B", "Sudden death", undefined]) expect(names(race)).toEqual(["Win", "Progress", "Eliminated"]);
  });
});
