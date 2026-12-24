// Irish conventions: €1,250.50 and DD/MM/YYYY.

export function euro(cents: number, opts: { whole?: boolean; sign?: boolean } = {}): string {
  const neg = cents < 0;
  const abs = Math.abs(cents);
  const showCents = !opts.whole || abs % 100 !== 0;
  const s = (abs / 100).toLocaleString("en-IE", {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  });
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

export function ordinal(n: number): string {
  return ["1st", "2nd", "3rd", "4th"][n - 1] ?? `${n}th`;
}

/** Longest message a bet can carry. */
export const MESSAGE_MAX = 80;

/** Longest comment on the night. */
export const COMMENT_MAX = 500;

export const LINE_LABEL = { WIN: "Win", PROGRESS: "Progress", ELIMINATED: "Eliminated" } as const;

/** "Betting opens at 20:00" (adds the date if it isn't today). */
export function opensText(startsAt: Date | string | null | undefined): string {
  if (!startsAt) return "Betting opens when the night starts";
  const d = new Date(startsAt);
  const today = new Date().toDateString() === d.toDateString();
  return `Betting opens ${today ? "" : `on ${dateIE(d)} `}at ${timeIE(d)}`;
}
