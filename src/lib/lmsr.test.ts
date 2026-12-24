import { describe, expect, it } from "vitest";
import {
  applyShares,
  bundle,
  bundlePrice,
  cost,
  fractionalOdds,
  stakeOdds,
  openingQ,
  pairs,
  prices,
  quote,
  sharesFor,
  worstCase,
} from "./lmsr";

const eq4 = () => openingQ([5, 5, 5, 5], 10);

describe("LMSR pricing (spec section 12)", () => {
  it("has 12 outcomes for a heat of 4 and 6 for a heat of 3", () => {
    expect(pairs(4)).toHaveLength(12);
    expect(pairs(3)).toHaveLength(6);
  });

  it("prices every Win at 25% in a fresh equal heat and shows 11/4", () => {
    const q = eq4();
    for (let r = 0; r < 4; r++) {
      const p = bundlePrice(q, 10, bundle(4, r, "WIN"));
      expect(p).toBeCloseTo(0.25, 10);
      expect(fractionalOdds(p)).toBe("11/4");
    }
  });

  it("€5 Win at b=10 on a 25% racer pays €12.33 and moves the price to about 53%", () => {
    const q = eq4();
    const idx = bundle(4, 0, "WIN");
    const qt = quote(q, 10, idx, 500, 500);
    expect(qt.feeCents).toBe(25);
    expect(qt.payoutCents).toBe(1233);
    const after = applyShares(q, idx, qt.shares);
    expect(bundlePrice(after, 10, idx)).toBeGreaterThan(0.52);
    expect(bundlePrice(after, 10, idx)).toBeLessThan(0.54);
  });

  it("splitting a €10 bet into two €5 bets gives the same total shares", () => {
    const q = eq4();
    const idx = bundle(4, 1, "PROGRESS");
    const one = sharesFor(q, 10, idx, 9.5);
    const a = sharesFor(q, 10, idx, 4.75);
    const b = sharesFor(applyShares(q, idx, a), 10, idx, 4.75);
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
    expect(fractionalOdds(0.5)).toBe("5/6"); // 1.9 decimal -> 0.9 -> 5/6
    expect(fractionalOdds(0.95 / 2)).toBe("Evens");
    expect(fractionalOdds(0.01)).toBe("66/1");
  });

  it("shows the odds a bet actually gets, fee not counted", () => {
    const q = eq4();
    const idx = bundle(4, 0, "WIN");
    const at = (c: number) => { const t = quote(q, 10, idx, c, 500); return stakeOdds(t.payoutCents, t.netCents); };
    expect(at(500)).toBe("6/4"); // €4.75 buys €12.33 -> 1.596 -> 6/4
    expect(at(200)).toBe("2/1"); // €1.90 buys €6.08 -> 2.2 -> 2/1
    expect(at(1000)).toBe("Evens"); // €9.50 buys €19.94 -> 1.099 -> Evens
    // A 2% long shot: the board used to say 40/1 while €5 paid €34.46.
    const ls = openingQ([90, 5, 3, 2], 10);
    const t = quote(ls, 10, bundle(4, 3, "WIN"), 500, 500);
    expect(t.payoutCents).toBe(3446);
    expect(stakeOdds(t.payoutCents, t.netCents)).toBe("6/1"); // 34.46 / 4.75 = 7.25 -> 6.25 -> 6/1
  });
});

