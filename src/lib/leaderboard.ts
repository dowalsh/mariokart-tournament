import { euro } from "./format";

export type LeaderboardBy = "BALANCE" | "PROFIT";

/** Betting profit: payouts minus stakes on settled bets only. Open, voided and refunded bets don't count. */
export function betProfitCents(bets: { status: string; stakeCents: number; payoutCents: number }[]): number {
  return bets
    .filter((b) => b.status === "WON" || b.status === "LOST")
    .reduce((s, b) => s + b.payoutCents - b.stakeCents, 0);
}

/** Approved people, best first. scoreCents is a balance or a profit, whichever Admin > Night > Settings picked. */
export function rankUsers<U extends { name: string; status: string; scoreCents: number }>(users: U[]): U[] {
  return users
    .filter((u) => u.status === "APPROVED")
    .sort((a, b) => b.scoreCents - a.scoreCents || a.name.localeCompare(b.name, "en-IE"));
}

/** Profits carry a + so they can't be mistaken for a balance. */
export function scoreText(cents: number, by: LeaderboardBy): string {
  return euro(cents, { sign: by === "PROFIT" && cents > 0 });
}
