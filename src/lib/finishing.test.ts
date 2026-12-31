import { describe, expect, it } from "vitest";
import { finishing, isOut, type FinishingBoard } from "./finishing";
import { ordinal } from "./format";

const race = (id: string, order: string, done = true, suddenDeath = false, through = 2): FinishingBoard["heats"][number] => ({
  id, state: done ? "APPROVED" : "LOCKED", through, suddenDeath,
  racers: [...order].map((x) => ({ id: x })), result: done ? { order: [...order] } : null,
});
// Time trials: a is fastest, then b, c...
const board = (heats: FinishingBoard["heats"], ...rounds: string[][]): FinishingBoard => ({
  heats, rounds: rounds.map((heatIds, i) => ({ number: i + 1, heatIds })),
  timeTrial: { rows: [..."abcdefghij"].map((racerId, i) => ({ racerId, ms: i === 9 ? null : 80000 + i })) },
});
const list = (b: FinishingBoard) => finishing(b).ranking.map((r) => `${r.place}${r.racerId}`).join(" ");

describe("finishing places", () => {
  it("ranks a round's losers by place in their race, then time trial, once the whole round is in", () => {
    expect(list(board([race("1", "hgfa"), race("2", "edcb", false)], ["1", "2"]))).toBe("");
    expect(list(board([race("1", "hgfa"), race("2", "edcb")], ["1", "2"]))).toBe("5c 6f 7a 8b");
  });
  it("keeps those places in later rounds, and the final goes by its result", () => {
    const heats = [race("1", "hgfa"), race("2", "edcb")];
    expect(list(board([...heats, race("3", "hged", false)], ["1", "2"], ["3"]))).toBe("5c 6f 7a 8b");
    expect(list(board([...heats, race("3", "hged")], ["1", "2"], ["3"]))).toBe("1h 2g 3e 4d 5c 6f 7a 8b");
  });
  it("counts someone put back in from their last round, and the one they replaced as out", () => {
    const f = finishing(board([race("1", "hgfa"), race("2", "edcb"), race("3", "ahge")], ["1", "2"], ["3"]));
    expect(f.of.get("a")).toEqual({ place: 1, heatId: "3" });
    expect(f.of.get("d")).toEqual({ place: 5, heatId: "2" });
  });
  it("puts sudden death's losers last, no time behind any time", () => {
    const sd = race("s", "ghij", true, true);
    expect(list(board([sd]))).toBe("9i 10j");
    expect(list(board([sd, race("1", "abcd", false), race("2", "efgh", false)], ["1", "2"]))).toBe("9i 10j");
  });
  it("knows who is still in as soon as their race is approved", () => {
    const inIt = (b: FinishingBoard) => [..."abcdefgh"].filter((x) => !isOut(b, x)).join("");
    const r1 = [race("1", "hgfa"), race("2", "edcb")];
    expect(inIt(board([race("1", "hgfa"), race("2", "edcb", false)], ["1", "2"]))).toBe("bcdegh");
    expect(inIt(board([...r1, race("3", "ahge", false)], ["1", "2"], ["3"]))).toBe("aegh"); // a put back in for d
    expect(inIt(board([...r1, race("3", "hged")], ["1", "2"], ["3"]))).toBe("h");
    expect(inIt(board([race("s", "abcd", true, true)]))).toBe("abefgh");
  });
  it("writes 21st, 22nd, 23rd and 11th", () => expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 24, 31].map(ordinal).join(" ")).toBe("1st 2nd 3rd 4th 11th 12th 13th 21st 22nd 23rd 24th 31st"));
});
