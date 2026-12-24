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
  const teen = n % 100 > 10 && n % 100 < 14;
  return `${n}${(!teen && ["", "st", "nd", "rd"][n % 10]) || "th"}`;
}

/** Longest message a bet can carry. */
export const MESSAGE_MAX = 80;

/** Longest comment on the night. */
export const COMMENT_MAX = 500;

export const LINE_LABEL = { WIN: "Win", PROGRESS: "Progress", ELIMINATED: "Eliminated" } as const;
