// LMSR pricing for one heat (spec section 4.4 and 11).
// Outcomes are every ordered (1st, 2nd) pair of the heat's racers.
// Win / Progress / Eliminated are bundles of those outcomes.
// Pure functions only: no database, no money rounding except where noted.

export type Line = "WIN" | "PROGRESS" | "ELIMINATED";

/** Ordered (1st, 2nd) pairs as racer indexes. 12 for a heat of 4, 6 for a heat of 3. */
export function pairs(n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j) out.push([i, j]);
  return out;
}

/** Bets open on a race. If only the winner goes through (some sudden death races), Progress would be
 *  the same as Win. If everyone goes through (2 racers in a normal heat), only Win means anything. */
export function openLines(n: number, through = 2): Line[] {
  if (n <= through) return ["WIN"];
  return through === 1 ? ["WIN", "ELIMINATED"] : ["WIN", "PROGRESS", "ELIMINATED"];
}

/** Outcome indexes that make up a bet line on racer r. `through`: how many of the race go through, 1 or 2. */
export function bundle(n: number, r: number, line: Line, through = 2): number[] {
  const ps = pairs(n);
  const idx: number[] = [];
  ps.forEach(([a, b], k) => {
    const inPair = a === r || (b === r && through > 1);
    if (line === "WIN" && a === r) idx.push(k);
    else if (line === "PROGRESS" && inPair) idx.push(k);
    else if (line === "ELIMINATED" && !inPair) idx.push(k);
  });
  return idx;
}

/** Rating for a racer with no rating (a new racer). Matches the ratings file's value for newcomers. */
export const DEFAULT_RATING = 7.4;

/** No finishing order opens below this price (spec 13.1, decided 24/12). Caps the worst case
 *  per heat at b ln(1/0.02) = 3.91 b however lopsided the ratings. Opening prices only:
 *  bets can still push any price lower, which doesn't raise the worst case. */
export const PAIR_FLOOR = 0.02;

/** Lift every price below `floor` to exactly `floor` and scale the rest down so they sum to 1.
 *  Repeats in case scaling pushes another price under the floor. */
export function applyFloor(p: number[], floor = PAIR_FLOOR): number[] {
  if (floor <= 0 || floor * p.length >= 1) return p.slice();
  let out = p.slice();
  for (let k = 0; k < p.length; k++) {
    const low = out.map((x) => x < floor);
    const nLow = low.filter(Boolean).length;
    if (nLow === 0) break;
    const rest = out.reduce((s, x, i) => s + (low[i] ? 0 : x), 0);
    out = out.map((x, i) => (low[i] ? floor : (x * (1 - floor * nLow)) / rest));
    if (out.every((x) => x >= floor - 1e-12)) break;
  }
  return out;
}

/** Plackett-Luce opening probabilities from ratings (weights), with the 2% floor per pair. */
export function openingProbs(ratings: number[], floor = PAIR_FLOOR): number[] {
  const w = ratings.map((r) => (r > 0 && Number.isFinite(r) ? r : 1));
  const W = w.reduce((s, x) => s + x, 0);
  return applyFloor(pairs(w.length).map(([i, j]) => (w[i] / W) * (w[j] / (W - w[i]))), floor);
}

/** Initial q from ratings: q_o = b ln P(o). */
export function openingQ(ratings: number[], b: number): number[] {
  return openingProbs(ratings).map((p) => b * Math.log(p));
}

function expWeights(q: number[], b: number): number[] {
  const m = Math.max(...q.map((x) => x / b));
  return q.map((x) => Math.exp(x / b - m));
}

/** Current price of every outcome (sums to 1). */
export function prices(q: number[], b: number): number[] {
  const e = expWeights(q, b);
  const Z = e.reduce((s, x) => s + x, 0);
  return e.map((x) => x / Z);
}

/** Current price of a bundle. */
export function bundlePrice(q: number[], b: number, idx: number[]): number {
  const p = prices(q, b);
  return idx.reduce((s, k) => s + p[k], 0);
}

/** Shares bought by spending `net` euros on bundle idx. */
export function sharesFor(q: number[], b: number, idx: number[], net: number): number {
  if (net <= 0) return 0;
  const e = expWeights(q, b);
  const set = new Set(idx);
  let SB = 0;
  let SN = 0;
  e.forEach((x, k) => (set.has(k) ? (SB += x) : (SN += x)));
  const Z = SB + SN;
  return b * Math.log((Z * Math.exp(net / b) - SN) / SB);
}

/** Cost function C(q) = b ln sum e^(q/b). */
export function cost(q: number[], b: number): number {
  const m = Math.max(...q.map((x) => x / b));
  return b * (m + Math.log(q.reduce((s, x) => s + Math.exp(x / b - m), 0)));
}

export function applyShares(q: number[], idx: number[], n: number): number[] {
  const out = q.slice();
  idx.forEach((k) => (out[k] += n));
  return out;
}

/** Worst-case house loss for a heat: b * ln(1 / smallest opening pair price). */
export function worstCase(b: number, opening: number[]): number {
  const p = prices(opening, b);
  return b * Math.log(1 / Math.min(...p));
}

/** Worst case for a heat from ratings directly. */
export function worstCaseFromRatings(b: number, ratings: number[]): number {
  const p = openingProbs(ratings);
  return b * Math.log(1 / Math.min(...p));
}

// ---- Money helpers (integer cents) ----

/** What a winning bet pays before the fee, rounded down to the cent. */
export function grossCents(shares: number): number {
  return Math.floor(shares * 100 + 1e-9);
}

/** The charity fee on a winning bet: a share of the winnings only, never of the stake. */
export function feeCents(winningsCents: number, feeBps: number): number {
  return Math.round((Math.max(0, winningsCents) * feeBps) / 10000);
}

/**
 * Quote a bet. The whole stake buys shares. If the bet wins, the fee comes out of
 * the winnings; if it loses, there's no fee. So a winner never gets back less than the stake.
 */
export function quote(q: number[], b: number, idx: number[], stakeCents: number, feeBps: number) {
  const shares = sharesFor(q, b, idx, stakeCents / 100);
  const gross = grossCents(shares);
  const winningsCents = gross - stakeCents;
  const fee = feeCents(winningsCents, feeBps);
  return { shares, grossCents: gross, winningsCents, feeCents: fee, payoutCents: gross - fee };
}

/** The chance a bet really pays at, before the fee: stake ÷ payout. The bigger the stake next to b, the
 *  further it sits above `chance`, the price before the bet. */
export function effectiveChance(chance: number, b: number, stakeCents: number): number {
  const q = [chance, 1 - chance].map((p) => b * Math.log(p));
  return stakeCents / 100 / sharesFor(q, b, [0], stakeCents / 100);
}

// ---- Fractional odds (spec section 11) ----

const FRACTIONS: [number, number][] = [
  [1, 100], [1, 50], [1, 33], [1, 25], [1, 20], [1, 16], [1, 14], [1, 12],
  [1, 10], [1, 8], [1, 6], [1, 5], [1, 4], [2, 7], [1, 3], [2, 5], [4, 9], [1, 2], [8, 15], [4, 7],
  [8, 13], [4, 6], [8, 11], [4, 5], [5, 6], [10, 11], [1, 1], [11, 10], [6, 5], [5, 4], [11, 8],
  [6, 4], [13, 8], [7, 4], [15, 8], [2, 1], [9, 4], [5, 2], [11, 4], [3, 1], [10, 3], [7, 2], [4, 1],
  [9, 2], [5, 1], [11, 2], [6, 1], [13, 2], [7, 1], [15, 2], [8, 1], [9, 1], [10, 1], [11, 1],
  [12, 1], [14, 1], [16, 1], [20, 1], [25, 1], [33, 1], [40, 1], [50, 1], [66, 1], [100, 1],
];

/** Shown for anything shorter than 1/100, so the odds never promise more than the bet pays. */
export const SHORTEST = "<1/100";

/** Round a profit multiple (decimal odds - 1) DOWN to the nearest standard fraction. */
export function toFraction(profitPerEuro: number): string {
  const x = profitPerEuro + 1e-9;
  let best: [number, number] | null = null;
  for (const f of FRACTIONS) if (f[0] / f[1] <= x) best = f;
  if (!best) return SHORTEST;
  if (best[0] === 1 && best[1] === 1) return "Evens";
  return `${best[0]}/${best[1]}`;
}

/** Fractional odds at a bundle price, before the fee, rounded DOWN to a standard fraction.
 *  This is the price before a bet moves it; the board and bet sheet use stakeOdds instead. */
export function fractionalOdds(price: number): string {
  return toFraction(1 / price - 1);
}

/**
 * The odds a bet actually gets, after its own price impact but before the fee on
 * winnings. So €5 that wins €7.79 before the fee shows as 6/4, and €2 or €10 show their own.
 */
export function stakeOdds(grossCents: number, stakeCents: number): string {
  if (stakeCents <= 0) return "—";
  return toFraction(grossCents / stakeCents - 1);
}
