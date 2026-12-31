import { describe, expect, it } from "vitest";
import { headToHead, pastFacts, type PastEntry } from "./pastFacts";

type Finish = PastEntry["finishes"][number];
const entry = (racerId: string, year: number, finishes: Partial<Finish>[] = [], more: Partial<PastEntry> = {}): PastEntry => ({
  racerId, year, place: 20, confidence: "CONFIRMED", trial: null, ...more,
  finishes: finishes.map((f) => ({ raceId: `${year}-${f.round}`, round: "HEAT", place: null, through: null, confidence: "CONFIRMED", ...f })),
});
const say = (entries: PastEntry[], years = [2022, 2023]) =>
  pastFacts(entries, years).map((f) => `${f.when}: ${f.text.replace(/\{(\d)\}/g, (_, n) => f.racerIds[Number(n)])}`);

describe("facts from past years", () => {
  it("says who knocked who out, even when nobody remembers the order", () => {
    const race = (through: boolean) => [{ round: "QF", through, confidence: "UNKNOWN" as const }];
    expect(say([entry("Ann", 2022, race(false)), entry("Bob", 2022, race(true))])).toEqual(["2022: Bob knocked Ann out in the quarter-finals"]);
  });
  it("says who was ahead when both went through", () => {
    const sf = (place: number) => [{ round: "SF", place, through: true }];
    expect(say([entry("Ann", 2022, sf(2)), entry("Bob", 2022, sf(1))])).toEqual(["2022: Bob finished ahead of Ann in the semi-finals"]);
    expect(say([entry("Ann", 2022, sf(2)), entry("Bob", 2022, sf(1)), entry("Ann", 2023, sf(2)), entry("Bob", 2023, sf(1))])).toEqual(["2022 and 2023: Bob finished ahead of Ann in the semi-finals twice"]);
  });
  it("keeps score, leaving out races we can't be sure of", () => {
    const race = (a: Partial<Finish>, b: Partial<Finish>) => ({ finishes: [{ racerId: "Ann", ...a }, { racerId: "Bob", ...b }].map((f) => ({ place: null, through: null, confidence: "CONFIRMED" as const, ...f })) });
    const races = [
      race({ place: 2, through: true }, { place: 1, through: true }),
      race({ place: 2 }, { place: 3 }),
      race({ through: true, confidence: "UNKNOWN" }, { through: false, confidence: "UNKNOWN" }),
      race({ place: 1, confidence: "GUESS" }, { place: 2 }),
    ];
    expect(headToHead(races, "Ann", "Bob")).toEqual({ a: 2, b: 1, unknown: 1 });
    expect(headToHead(races, "Bob", "Ann")).toEqual({ a: 1, b: 2, unknown: 1 });
  });
  it("spots revenge", () => {
    const race = (through: boolean) => [{ round: "SF", through }];
    expect(say([entry("Ann", 2022, race(false)), entry("Bob", 2022, race(true)), entry("Ann", 2023, race(true)), entry("Bob", 2023, race(false))])[0])
      .toBe("2022 and 2023: Bob knocked Ann out in 2022. Ann got revenge in 2023");
  });
  it("counts finals between them", () => {
    const final = (id: string, year: number, place: number) => entry(id, year, [{ round: "FINAL", place, through: false }], { place });
    expect(say([final("Ann", 2022, 1), final("Bob", 2022, 2)])).toContain("2022: Ann beat Bob to win the title");
    expect(say([final("Ann", 2022, 2), final("Bob", 2022, 3), final("Ann", 2023, 1), final("Bob", 2023, 4)])[0]).toBe("2022 and 2023: Ann has beaten Bob in the final twice");
  });
  it("never states a guessed or unknown place, or a knockout from a round nobody went out in", () => {
    const race = (place: number | null, confidence: Finish["confidence"], round = "HEAT") => [{ round, place, through: true, confidence }];
    expect(say([entry("Ann", 2022, race(1, "GUESS")), entry("Bob", 2022, race(2, "GUESS"))])).toEqual([]);
    expect(say([entry("Ann", 2022, race(1, "CONFIRMED", "GROUP")), entry("Bob", 2022, race(4, "CONFIRMED", "GROUP"))])).toEqual(["2022: Ann finished ahead of Bob in the group stage"]);
    expect(say([entry("Ann", 2022, [{ round: "QF" }]), entry("Bob", 2022, [{ round: "QF" }])])).toEqual([]);
  });
  it("only calls a best finish when no guessed year could beat it", () => {
    expect(say([entry("Ann", 2022, [], { place: 6 })])).toEqual(["2022: Ann's best finish so far is 6th"]);
    expect(say([entry("Ann", 2022, [], { place: 6 }), entry("Ann", 2023, [], { place: 5, confidence: "GUESS" })])).toEqual([]);
  });
  it("only compares time trials that were written down in full", () => {
    const t = (id: string, ms: number, exact = true) => entry(id, 2023, [], { trial: { ms, exact } });
    expect(say([t("Ann", 90100), t("Bob", 90000)])).toEqual(["2023: Bob was only 0.100 seconds faster than Ann in the time trial"]);
    expect(say([t("Ann", 90100, false), t("Bob", 90000)])).toEqual([]);
  });
  it("puts each pair's best fact before anyone's second", () => {
    const sf = (id: string, through: boolean) => entry(id, 2022, [{ round: "SF", through }], { trial: { ms: 90000, exact: true } });
    const pairs = pastFacts([sf("Ann", true), sf("Bob", false), sf("Cat", false)], [2022]).map((f) => [...f.racerIds].sort().join());
    expect(new Set(pairs.slice(0, 3)).size).toBe(3);
  });
});
