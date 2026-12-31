import { describe, expect, it } from "vitest";
import { kartIq, parsePastCsv, pastStats, ratingFromKartIq, yearScore, thisYearsImproved, weights } from "./kartIq";

const T = [
  { year: 2024, racers: 5, estimated: false },
  { year: 2023, racers: 11, estimated: true },
];
const P = (racerId: string, year: number, place: number) => ({ racerId, year, place });

describe("Kart IQ", () => {
  it("scores the share of other racers beaten, rounded up", () => {
    expect(yearScore(1, [1, 2, 3], 37)).toBe(100);
    expect(yearScore(6, [5, 6, 7], 37)).toBe(87);
    expect(yearScore(37, [36, 37], 37)).toBe(0);
  });
  it("gives a shared place the middle of the places shared", () => {
    expect(yearScore(5, [5, 5, 9], 25)).toBe(78); // 6.5th
    expect(yearScore(9, [5, 9], 11)).toBe(10); // last group: 9 to 11 = 10th
  });
  it("weights newer years more and skips missed ones", () => {
    expect(weights(6)).toEqual([0.5, 0.25, 0.125, 0.0625, 0.03125, 0.03125]);
    expect(weights(2)).toEqual([0.5, 0.5]);
    expect(kartIq([100, 0, 0])).toBe(50);
    expect(kartIq([null, 80])).toBe(80);
    expect(kartIq([null, null])).toBeNull();
    expect(kartIq([87, 98, 100, 80, 80])).toBeCloseTo(90.5, 1);
  });
  it("never moves for someone who misses a tournament, however many", () => {
    let scores: (number | null)[] = [40, null, 90, 60, 10];
    const before = kartIq(scores)!;
    for (let i = 0; i < 10; i++) {
      scores = [null, ...scores];
      expect(kartIq(scores)).toBeCloseTo(before, 9);
    }
  });
  it("puts a newcomer's 7.4 rating at a Kart IQ of 40", () => expect(ratingFromKartIq(40)).toBe(7.4));
});

describe("past stats", () => {
  const s = pastStats(T, [P("a", 2024, 1), P("a", 2023, 1), P("b", 2024, 2), P("b", 2023, 11), P("c", 2023, 5), P("d", 2024, 5), P("d", 2023, 2)]);
  const kinds = (id: string) => s.get(id)!.badges.map((b) => b.kind);
  it("gives out the badges", () => {
    expect(kinds("a")).toEqual(["crown", "champion", "finalist"]);
    expect(s.get("a")!.badges[1]).toEqual({ kind: "champion", years: [2023, 2024] });
    expect(kinds("b")).toEqual(["finalist", "improved"]);
    expect(kinds("c")).toEqual([]);
    expect(kinds("d")).toEqual(["finalist", "unimproved"]);
  });
  it("makes 5 tournaments Elite, and 6 or more Legend", () => {
    const years = [2027, 2026, 2025, 2024, 2023, 2022, 2021];
    const level = (n: number) =>
      pastStats(years.map((year) => ({ year, racers: 10, estimated: false })), years.slice(0, n).map((y) => P("z", y, 5))).get("z")!.level;
    expect([4, 5, 6, 7].map(level)).toEqual(["Veteran", "Elite", "Legend", "Legend"]);
  });
  it("counts appearances and marks missed years", () => {
    expect(s.get("a")!.level).toBe("Regular");
    expect(s.get("c")).toMatchObject({ level: "N-Plates", lastYear: null, appearances: 1 });
    expect(s.get("c")!.results).toEqual([{ year: 2024, place: null, racers: 5 }, { year: 2023, place: 5, racers: 11 }]);
  });
});

describe("Kart IQ over time", () => {
  const T3 = [...T, { year: 2025, racers: 5, estimated: false }];
  const s = pastStats(T3, [P("a", 2023, 1), P("a", 2024, 5), P("b", 2024, 1), P("c", 2025, 3), P("x", 2023, 2), P("x", 2024, 2)]);
  it("ends on today's Kart IQ and only uses results up to each year", () => {
    const a = s.get("a")!;
    expect(a.history.map((h) => [h.year, h.raced])).toEqual([[2023, true], [2024, true], [2025, false]]);
    expect(a.history[0].kartIq).toBe(100);
    expect(a.history[2].kartIq).toBe(a.kartIqExact);
  });
  it("starts from the first year they raced and carries on over a missed one", () => {
    expect(s.get("b")!.history).toEqual([{ year: 2024, kartIq: 100, raced: true }, { year: 2025, kartIq: 100, raced: false }]);
    expect(s.get("c")!.history).toHaveLength(1);
  });
});

describe("past results CSV", () => {
  it("reads years, totals, estimates and missed years", () => {
    const r = parsePastCsv("name,2023,2024\nTotal racers,~11,5\nNiamh,1,\nPeter,-,2\n");
    expect(r).toEqual({
      tournaments: [{ year: 2023, racers: 11, estimated: true }, { year: 2024, racers: 5, estimated: false }],
      racers: [{ name: "Niamh", places: [{ year: 2023, place: 1 }] }, { name: "Peter", places: [{ year: 2024, place: 2 }] }],
    });
  });
  it("explains what's wrong", () => {
    for (const csv of ["", "name,rating\nNiamh,6", "name,2024\nNiamh,1", "name,2024\nTotal racers,5\nNiamh,6", "name,2024\nTotal racers,5\nNiamh,x"])
      expect(parsePastCsv(csv)).toHaveProperty("error");
  });
});

it("finds this year's most improved and most unimproved among people who raced before", () => {
  const past = [{ year: 2025, racers: 4, estimated: false }];
  const places = [["a", 1], ["b", 2], ["c", 3], ["d", 4]].map(([racerId, place]) => ({ racerId: racerId as string, place: place as number, year: 2025 }));
  const now = ["new", "d", "b", "c", "a"].map((racerId, i) => ({ racerId, place: i + 1 }));
  const got = thisYearsImproved(past, places, 2026, now);
  expect(got.most?.racerIds).toEqual(["d"]);
  expect(got.least?.racerIds).toEqual(["a"]);
  expect(got.most!.by).toBeGreaterThan(0);
  expect(got.least!.by).toBeLessThan(0);
  // Someone typing this year's results in early changes nothing.
  expect(thisYearsImproved([...past, { year: 2026, racers: 5, estimated: false }], [...places, ...now.map((n) => ({ ...n, year: 2026 }))], 2026, now)).toEqual(got);
  expect(thisYearsImproved([], [], 2026, now)).toEqual({ most: null, least: null });
});
