import { describe, expect, it } from "vitest";
import { kartIq, parsePastCsv, pastStats, ratingFromKartIq, yearScore } from "./kartIq";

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
    expect(kartIq([100, 0])).toBeCloseTo(66.67, 1);
    expect(kartIq([null, 80])).toBe(80);
    expect(kartIq([null, null])).toBeNull();
    expect(kartIq([87, 98, 100, 80, 80])).toBeCloseTo(90.5, 1);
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
  it("counts appearances and marks missed years", () => {
    expect(s.get("a")!.level).toBe("Regular");
    expect(s.get("c")).toMatchObject({ level: "N-Plates", lastYear: null, appearances: 1 });
    expect(s.get("c")!.results).toEqual([{ year: 2024, place: null, racers: 5 }, { year: 2023, place: 5, racers: null }]);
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
