import { describe, expect, it } from "vitest";
import { iqLines, spread } from "./iqLines";

const p = (year: number | null, kartIq: number, raced = true) => ({ year, kartIq, raced });

describe("Kart IQ lines", () => {
  it("puts everyone on the same years and leaves out newcomers", () => {
    const { axis, lines } = iqLines([
      { id: "a", history: [p(2024, 50), p(2025, 60)] },
      { id: "b", history: [p(2022, 10), p(2023, 20), p(2024, 20, false), p(2025, 30)] },
      { id: "new", history: [] },
    ]);
    expect(axis).toEqual([2022, 2023, 2024, 2025]);
    expect(lines.map((l) => l.id)).toEqual(["a", "b"]);
  });
  it("carries every line on to Now when an admin has set someone's number", () => {
    const { axis, lines } = iqLines([
      { id: "a", history: [p(2025, 60), p(null, 88, false)] },
      { id: "b", history: [p(2025, 30)] },
    ]);
    expect(axis).toEqual([2025, null]);
    expect(lines[1].points).toEqual([p(2025, 30), p(null, 30, false)]);
  });
  it("has nothing to draw when nobody has raced before", () => {
    expect(iqLines([{ id: "new", history: [] }])).toEqual({ axis: [], lines: [] });
  });
});

describe("spreading labels", () => {
  it("leaves labels alone when they're clear of each other", () => expect(spread([80, 20], 25, 0, 100)).toEqual([80, 20]));
  it("separates ties and stays inside the chart", () => {
    expect(spread([50, 50], 20, 0, 100)).toEqual([50, 70]);
    expect(spread([95, 100, 98], 20, 0, 100)).toEqual([60, 100, 80]);
    expect(spread([-5, 0], 20, 0, 100)).toEqual([0, 20]);
  });
});
