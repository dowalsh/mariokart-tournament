// Irish conventions: €1,250.50 and DD/MM/YYYY.

/** `whole` drops the cents when there are none. `total` is for summaries, not anyone's own money: at most one decimal place. */
export function euro(cents: number, opts: { whole?: boolean; total?: boolean; sign?: boolean } = {}): string {
  const abs = opts.total ? Math.round(Math.abs(cents) / 10) * 10 : Math.abs(cents);
  const neg = cents < 0 && abs > 0;
  const digits = abs % 100 === 0 && (opts.whole || opts.total) ? 0 : opts.total ? 1 : 2;
  const s = (abs / 100).toLocaleString("en-IE", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const sign = neg ? "−" : opts.sign ? "+" : "";
  return `${sign}€${s}`;
}

export function dateIE(d: Date | string): string {
  const x = new Date(d);
  const dd = String(x.getDate()).padStart(2, "0");
  const mm = String(x.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${x.getFullYear()}`;
}

export function timeIE(d: Date | string): string {
  return new Date(d).toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit" });
}

/** 2026 is "MK26". */
export const mk = (year: number) => `MK${String(year).slice(-2)}`;

export function ordinal(n: number): string {
  const teen = n % 100 > 10 && n % 100 < 14;
  return `${n}${(!teen && ["", "st", "nd", "rd"][n % 10]) || "th"}`;
}

/** Longest message a bet can carry. */
export const MESSAGE_MAX = 80;

/** The only top-up people can ask for. Admins can still credit any amount. */
export const TOP_UP_CENTS = 2000;

/** Longest comment on the night. */
export const COMMENT_MAX = 500;

const LINE_LABEL = { WIN: "Win", PROGRESS: "Progress", ELIMINATED: "Eliminated" } as const;
/** Nobody goes through from the final or a custom race, so their bets are named by where the racer finishes. */
const FINAL_LINE_LABEL = { WIN: "1st", PROGRESS: "1st/2nd", ELIMINATED: "3rd/4th" } as const;

/** Races people go through from: heats, QFs, SFs and sudden death, by the names in lib/raceName.ts. */
const GOES_THROUGH = /^((Round \d+ heat|Heat|QF|SF) [A-Z]|Sudden death( [A-Z])?)$/;
/** The final and custom races are only about where you finish: nobody goes through. */
export const byPlace = (race: string | undefined) => race !== undefined && !GOES_THROUGH.test(race);

/** What a bet is called on the race with this name. `racers`: how many are in it, if you know. */
export const lineLabel = (line: keyof typeof LINE_LABEL, race: string | undefined, racers = 4): string =>
  !byPlace(race) ? LINE_LABEL[line] : line === "ELIMINATED" && racers === 3 ? "3rd" : FINAL_LINE_LABEL[line];

/** What each kind of balance change is called. */
export const LEDGER_LABEL: Record<string, string> = {
  SIGNUP_BALANCE: "Sign-up credit", TOPUP: "Top-up", BET_STAKE: "Bet", BET_FEE: "Fee", PAYOUT: "Winnings", REFUND_STAKE: "Refund",
  REFUND_FEE: "Fee refund", RESETTLE_REVERSAL: "Result corrected", ADJUSTMENT: "Adjustment", DONATION: "Donation", PAID_OUT: "Paid out",
};
