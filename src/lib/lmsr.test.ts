import { describe, expect, it } from "vitest";
import {
  applyFloor,
  applyShares,
  bundle,
  bundlePrice,
  cost,
  fractionalOdds,
  stakeOdds,
  toFraction,
  openingProbs,
  openingQ,
  openLines,
  pairs,
  prices,
  quote,
  sharesFor,
  worstCase,
  worstCaseFromRatings,
  effectiveChance,
} from "./lmsr";

const eq4 = () => openingQ([5, 5, 5, 5], 10);

describe("LMSR pricing (spec section 12)", () => {
  it("has 12 outcomes for a heat of 4 and 6 for a heat of 3", () => {
    expect(pairs(4)).toHaveLength(12);
    expect(pairs(3)).toHaveLength(6);
  });

  it("prices every Win at 25% in a fresh equal heat and shows 3/1", () => {
    const q = eq4();
    for (let r = 0; r < 4; r++) {
      const p = bundlePrice(q, 10, bundle(4, r, "WIN"));
      expect(p).toBeCloseTo(0.25, 10);
      expect(fractionalOdds(p)).toBe("3/1");
    }
  });

  it("€5 Win at b=10 on a 25% racer wins €7.79, pays €12.40 after the 39c fee, and moves the price to about 55%", () => {
    const q = eq4();
    const idx = bundle(4, 0, "WIN");
    const qt = quote(q, 10, idx, 500, 500);
    expect(qt.grossCents).toBe(1279);
    expect(qt.feeCents).toBe(39);
    expect(qt.payoutCents).toBe(1240);
    const after = applyShares(q, idx, qt.shares);
    expect(bundlePrice(after, 10, idx)).toBeGreaterThan(0.54);
    expect(bundlePrice(after, 10, idx)).toBeLessThan(0.55);
  });

  it("splitting a €10 bet into two €5 bets gives the same total shares", () => {
    const q = eq4();
    const idx = bundle(4, 1, "PROGRESS");
    const one = sharesFor(q, 10, idx, 10);
    const a = sharesFor(q, 10, idx, 5);
    const b = sharesFor(applyShares(q, idx, a), 10, idx, 5);
    expect(a + b).toBeCloseTo(one, 9);
  });

  it("buying Progress then Eliminated with equal shares costs exactly those shares (no arbitrage)", () => {
    const q = eq4();
    const prog = bundle(4, 2, "PROGRESS");
    const elim = bundle(4, 2, "ELIMINATED");
    const n = 7;
    const q1 = applyShares(q, prog, n);
    const q2 = applyShares(q1, elim, n);
    expect(cost(q2, 10) - cost(q, 10)).toBeCloseTo(n, 9);
  });

  it("keeps prices consistent: Win sums to 1, Progress+Eliminated = 1, Progress sums to 2", () => {
    let q = openingQ([3, 5, 7, 9], 12);
    q = applyShares(q, bundle(4, 0, "WIN"), 4);
    q = applyShares(q, bundle(4, 3, "ELIMINATED"), 9);
    let win = 0;
    let prog = 0;
    for (let r = 0; r < 4; r++) {
      win += bundlePrice(q, 12, bundle(4, r, "WIN"));
      prog += bundlePrice(q, 12, bundle(4, r, "PROGRESS"));
      expect(
        bundlePrice(q, 12, bundle(4, r, "PROGRESS")) + bundlePrice(q, 12, bundle(4, r, "ELIMINATED")),
      ).toBeCloseTo(1, 10);
    }
    expect(win).toBeCloseTo(1, 10);
    expect(prog).toBeCloseTo(2, 10);
    expect(prices(q, 12).reduce((s, x) => s + x, 0)).toBeCloseTo(1, 10);
  });

  it("worst case matches b ln 12 for equal heats of 4 and b ln 6 for heats of 3", () => {
    expect(worstCase(10, eq4())).toBeCloseTo(10 * Math.log(12), 9);
    expect(worstCase(10, openingQ([1, 1, 1], 10))).toBeCloseTo(10 * Math.log(6), 9);
    expect(worstCase(10, eq4())).toBeCloseTo(24.85, 2);
  });

  it("worst case matches the formula for seeded openings and bounds the real loss", () => {
    const b = 10;
    const q0 = openingQ([2, 4, 6, 8], b);
    const wc = worstCase(b, q0);
    // Throw money at every outcome's Win and see the max house loss never exceeds wc.
    let q = q0;
    let netIn = 0;
    for (let k = 0; k < 40; k++) {
      const idx = bundle(4, k % 4, "WIN");
      const n = sharesFor(q, b, idx, 3);
      q = applyShares(q, idx, n);
      netIn += 3;
    }
    const ps = pairs(4);
    for (let o = 0; o < ps.length; o++) {
      const paid = q[o] - q0[o];
      expect(paid - netIn).toBeLessThanOrEqual(wc + 1e-6);
    }
  });

  it("rounds odds down to standard fractions", () => {
    expect(fractionalOdds(0.5)).toBe("Evens");
    expect(fractionalOdds(0.54)).toBe("5/6"); // 1.852 decimal -> 0.852 -> 5/6
    expect(fractionalOdds(0.01)).toBe("66/1");
  });

  it("never overstates very short odds", () => {
    expect(toFraction(0.0999)).toBe("1/12");
    expect(toFraction(0.02)).toBe("1/50");
    expect(toFraction(0.009)).toBe("<1/100");
  });

  it("takes the fee from winnings only, so a winning bet never pays less than its stake", () => {
    for (const price of [0.02, 0.25, 0.5, 0.9, 0.95, 0.99, 0.999]) {
      const q = [10 * Math.log(price), 10 * Math.log(1 - price)];
      for (const stake of [1, 7, 200, 500, 1000, 12345]) {
        const t = quote(q, 10, [0], stake, 500);
        expect(t.payoutCents).toBeGreaterThanOrEqual(stake);
        expect(t.feeCents).toBe(Math.round(t.winningsCents * 0.05));
        expect(t.payoutCents).toBe(stake + t.winningsCents - t.feeCents);
      }
    }
  });

  it("shows the odds a bet actually gets, before the fee", () => {
    const q = eq4();
    const idx = bundle(4, 0, "WIN");
    const at = (c: number) => { const t = quote(q, 10, idx, c, 500); return stakeOdds(t.grossCents, c); };
    expect(at(500)).toBe("6/4"); // €5 grosses €12.79 -> 1.559 -> 6/4
    expect(at(200)).toBe("2/1"); // before the 5% fee on winnings
    expect(at(1000)).toBe("Evens"); // a bigger bet moves its own price further
    // A 2% long shot: its own €5 bet shortens it a lot.
    const ls = openingProbs([90, 5, 3, 2], 0).map((p) => 10 * Math.log(p)); // without the 2% minimum
    const t = quote(ls, 10, bundle(4, 3, "WIN"), 500, 500);
    expect(t.payoutCents).toBe(3359);
    expect(stakeOdds(t.grossCents, 500)).toBe("6/1"); // 35.09 / 5 = 7.02 -> 6.02 -> 6/1
  });

  it("opens no finishing order below 2%, and leaves balanced heats alone", () => {
    const p = openingProbs([9, 3, 1, 1]);
    expect(Math.min(...p)).toBeCloseTo(0.02, 12);
    expect(p.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
    expect(worstCaseFromRatings(10, [9, 3, 1, 1])).toBeCloseTo(10 * Math.log(50), 9); // €39.12, was €52.04
    expect(openingProbs([1, 1, 1, 1])).toEqual(openingProbs([1, 1, 1, 1], 0));
    expect(openingProbs([1, 1, 1])).toEqual(openingProbs([1, 1, 1], 0));
    // Order of prices is kept: the floor only squashes the tail.
    const raw = openingProbs([9, 3, 1, 1], 0);
    const fav = raw.indexOf(Math.max(...raw));
    expect(p.indexOf(Math.max(...p))).toBe(fav);
    // A second pass is needed when scaling pushes another price under the floor.
    const two = applyFloor([0.01, 0.0205, 0.9695]);
    expect(Math.min(...two)).toBeCloseTo(0.02, 12);
    expect(two.reduce((s, x) => s + x, 0)).toBeCloseTo(1, 12);
  });

  it("caps any heat of 4 at b ln 50 however lopsided the ratings", () => {
    for (const r of [[100, 1, 1, 1], [50, 40, 1, 1], [1000, 100, 10, 1]]) {
      expect(worstCaseFromRatings(15, r)).toBeLessThanOrEqual(15 * Math.log(50) + 1e-9);
    }
  });
});


describe("only the winner goes through", () => {
  it("has no Progress, and Win + Eliminated cover everything", () => {
    expect(openLines(4, 1)).toEqual(["WIN", "ELIMINATED"]);
    expect(openLines(2, 1)).toEqual(["WIN", "ELIMINATED"]);
    expect(openLines(2)).toEqual(["WIN"]);
    const q = openingQ([30, 20, 10, 5], 10);
    for (const r of [0, 1, 2, 3])
      expect(bundlePrice(q, 10, bundle(4, r, "WIN", 1)) + bundlePrice(q, 10, bundle(4, r, "ELIMINATED", 1))).toBeCloseTo(1, 9);
  });
});

describe("effectiveChance", () => {
  it("matches the same bet on an even heat of 4", () => {
    const n = sharesFor(openingQ([1, 1, 1, 1], 10), 10, bundle(4, 0, "WIN"), 5);
    expect(effectiveChance(0.25, 10, 500)).toBeCloseTo(5 / n, 9);
  });
  it("rises with the stake and nears the real chance as b grows", () => {
    expect(effectiveChance(0.25, 10, 1000)).toBeGreaterThan(effectiveChance(0.25, 10, 200));
    expect(effectiveChance(0.25, 100000, 1000)).toBeCloseTo(0.25, 3);
  });
});
