import { describe, expect, it } from "vitest";
import { suggestOdds, trialPoints } from "./oddsReview";

describe("odds ratings after the time trial", () => {
  const times = [80, 82, 84, 86, 88, 90, 92, 94, 96];
  it("goes by thirds of the times", () => expect(times.map((t) => trialPoints(t, times))).toEqual([10, 10, 10, 0, 0, 0, -10, -10, -10]));
  it("says nothing without a time, or with too few to compare", () => {
    expect(trialPoints(null, times)).toBe(0);
    expect(trialPoints(80, [80, 90])).toBe(0);
  });
  it("counts from before the trial, so it never adds twice", () => {
    const fresh = { oddsRating: null, oddsBefore: null, trialPoints: null };
    expect(suggestOdds(fresh, 10)).toMatchObject({ now: 40, suggested: 50, pending: true });
    const done = { oddsRating: 50, oddsBefore: 40, trialPoints: 10 };
    expect(suggestOdds(done, 10)).toMatchObject({ suggested: 50, pending: false });
    expect(suggestOdds(done, -10)).toMatchObject({ suggested: 30, pending: true }); // time corrected
  });
  it("keeps an admin's own number once they've dealt with it", () =>
    expect(suggestOdds({ oddsRating: 70, oddsBefore: 40, trialPoints: 10 }, 10)).toMatchObject({ suggested: 70, pending: false }));
  it("stays from 0 to 100", () => expect(suggestOdds({ oddsRating: 100, oddsBefore: null, trialPoints: null }, 10).suggested).toBe(100));
});
