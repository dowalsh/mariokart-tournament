import { describe, expect, it } from "vitest";
import { lineLabel } from "./format";

describe("lineLabel", () => {
  const names = (race?: string) => (["WIN", "PROGRESS", "ELIMINATED"] as const).map((l) => lineLabel(l, race));
  it("names the final's bets by finishing place", () => expect(names("Final")).toEqual(["1st", "1st/2nd", "3rd/4th"]));
  it("keeps Win, Progress and Eliminated everywhere else", () => {
    for (const race of ["Heat A", "SF B", "Sudden death", undefined]) expect(names(race)).toEqual(["Win", "Progress", "Eliminated"]);
  });
});
