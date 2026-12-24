import { describe, expect, it } from "vitest";
import { betProfitCents, rankUsers, scoreText } from "./leaderboard";

describe("leaderboard", () => {
  it("profit counts settled bets only", () => {
    expect(
      betProfitCents([
        { status: "WON", stakeCents: 500, payoutCents: 1200 },
        { status: "LOST", stakeCents: 200, payoutCents: 0 },
        { status: "OPEN", stakeCents: 1000, payoutCents: 0 },
        { status: "VOIDED", stakeCents: 1000, payoutCents: 0 },
        { status: "REFUNDED", stakeCents: 1000, payoutCents: 0 },
      ]),
    ).toBe(500);
    expect(betProfitCents([])).toBe(0);
  });

  it("ranks approved people by score, ties by name", () => {
    const u = (name: string, scoreCents: number, status = "APPROVED") => ({ name, scoreCents, status });
    const ranked = rankUsers([u("Rory", 0), u("Aoife", 0), u("Will", -300), u("Niamh", 700), u("Pat", 900, "PENDING")]);
    expect(ranked.map((x) => x.name)).toEqual(["Niamh", "Aoife", "Rory", "Will"]);
  });

  it("shows a + on profits only", () => {
    expect(scoreText(700, "PROFIT")).toBe("+€7.00");
    expect(scoreText(0, "PROFIT")).toBe("€0.00");
    expect(scoreText(-300, "PROFIT")).toBe("−€3.00");
    expect(scoreText(700, "BALANCE")).toBe("€7.00");
  });
});
