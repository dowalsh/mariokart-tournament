// How each past year is laid out on /past, left to right. The nights ran differently, so each year picks its own
// columns; the pieces they're built from (components/past) are shared. The results themselves are in the database.

export type Tone = "orange" | "blue" | "silver" | "purple" | "pink" | "green";

/** One column, or one page on a phone. */
export type Column = { title: string; short: string; tone: Tone } & (
  | {
      kind: "races";
      round: string;
      league?: string;
      wide?: boolean; // two races side by side
      seeding?: boolean; // nobody went out in it, so nobody is faded
    }
  | { kind: "standings"; league?: string; note?: string } // just where people finished, for races nobody wrote down
);

const QF: Column = { kind: "races", title: "Quarter-finals", short: "QFs", tone: "purple", round: "QF" };
const SF: Column = { kind: "races", title: "Semi-finals", short: "SFs", tone: "pink", round: "SF" };
const FINAL: Column = { kind: "races", title: "Final", short: "Final", tone: "green", round: "FINAL" };
const HEATS: Column = { kind: "races", title: "Heats", short: "Heats", tone: "blue", round: "HEAT", wide: true };
const SUDDEN: Column = { kind: "races", title: "Sudden death", short: "Sudden", tone: "orange", round: "SUDDEN_DEATH" };
const POSITIONS: Column = { kind: "standings", title: "Final positions", short: "All", tone: "green" };

const LAYOUTS: Record<number, Column[]> = {
  2021: [
    { kind: "races", title: "Qualifiers", short: "Quals", tone: "blue", round: "QUALIFIER", seeding: true },
    { kind: "races", title: "Elimination round", short: "Elim", tone: "purple", round: "ELIMINATION" },
    SF,
    FINAL,
  ],
  2022: [HEATS, QF, SF, FINAL],
  // 150cc was the title race. 50cc went out straight after the groups and 100cc all finished below 150cc.
  2023: [
    { kind: "races", title: "Groups", short: "Groups", tone: "blue", round: "GROUP", wide: true, seeding: true },
    { kind: "standings", title: "50cc", short: "50cc", tone: "orange", league: "50cc", note: "Out after the groups. In time trial order." },
    { kind: "standings", title: "100cc", short: "100cc", tone: "silver", league: "100cc", note: "Out of the title race. In time trial order." },
    { ...QF, title: "150cc quarter-finals", league: "150cc" },
    { ...SF, title: "150cc semi-finals", league: "150cc" },
    { ...FINAL, title: "150cc final", league: "150cc" },
  ],
  2024: [POSITIONS],
  2026: [SUDDEN, HEATS, QF, SF, FINAL],
  2025: [SUDDEN, HEATS, QF, SF, FINAL],
};

export const pastLayout = (year: number): Column[] => LAYOUTS[year] ?? [POSITIONS];

export type Confidence = "CONFIRMED" | "LIKELY" | "GUESS" | "UNKNOWN";

/** `mark` goes after the name. Unknown places show a dot in place of the number instead. */
export const CONFIDENCE: Record<Confidence, { mark: string; label: string }> = {
  CONFIRMED: { mark: "", label: "Confirmed" },
  LIKELY: { mark: "*", label: "Worked out from what we know" },
  GUESS: { mark: "**", label: "Best guess" },
  UNKNOWN: { mark: "", label: "Not known" },
};
