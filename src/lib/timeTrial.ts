// Time trials: reading times, ranking them, and who gets into the bracket.

/** Places in Round 1. */
export const BRACKET = 32;

/**
 * "1:20.859", "120859" or part of one, as milliseconds. Digits that are missing
 * or typed as X become 9, the slowest it could have been, so nobody gains from a
 * time that was only half caught. (Tens of seconds can only go up to 5.)
 */
export function parseTime(text: string): number | null {
  const m = /^(\d)[:.,]?([\dX]{0,2})[:.,]?([\dX]{0,3})$/.exec(text.trim().toUpperCase().replace(/\s+/g, ""));
  if (!m) return null;
  const [, min, sec, thou] = m;
  if (sec.length < 2 && thou) return null; // "1:5.2" could be 1:05.2 or 1:52
  const tens = !sec[0] || sec[0] === "X" ? "5" : sec[0];
  if (tens > "5") return null;
  const nines = (s: string, n: number) => s.replace(/X/g, "9").padEnd(n, "9");
  const ms = (Number(min) * 60 + Number(tens + nines(sec.slice(1), 1))) * 1000 + Number(nines(thou, 3));
  return ms > 0 ? ms : null;
}

export function formatTime(ms: number): string {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}.${String(ms % 1000).padStart(3, "0")}`;
}

/**
 * How many go straight through and how many race for what's left. Sudden death
 * races have up to 4 racers and one winner, so each one knocks out up to 3:
 * 38 racers = 30 through + 8 racing for 2 places; 35 = 31 through + 4 for 1.
 */
export function cut(racers: number) {
  const races = Math.ceil(Math.max(0, racers - BRACKET) / 3);
  const through = Math.min(racers, BRACKET) - races;
  return { through, races, suddenDeath: races ? racers - through : 0 };
}

type Entry = { id: string; name: string; ms: number | null; at: Date | null };

/** Fastest first. Equal times go to whoever set theirs first. No time yet = last. */
export function standings<T extends Entry>(racers: T[]): T[] {
  return racers.slice().sort(
    (a, b) =>
      (a.ms ?? Infinity) - (b.ms ?? Infinity) || +(a.at ?? 0) - +(b.at ?? 0) || a.name.localeCompare(b.name),
  );
}

export type TrialStatus = "THROUGH" | "SUDDEN_DEATH" | "OUT" | null;
type Race = { id: string; racerIds: string[]; winner: string | null };

/** The table everyone sees. Once sudden death is drawn, who's in it comes from the races, not the times. */
export function trialView<T extends Entry>(racers: T[], races: Race[]) {
  const field = standings(racers);
  const c = cut(field.length);
  const slowest = field.slice(c.through).map((r) => r.id);
  const inRace = (id: string) => races.find((h) => h.racerIds.includes(id));
  const status = (id: string, i: number, ms: number | null): TrialStatus => {
    const race = inRace(id);
    if (race) return !race.winner ? "SUDDEN_DEATH" : race.winner === id ? "THROUGH" : "OUT";
    if (ms === null) return null;
    return races.length || i < c.through ? "THROUGH" : "SUDDEN_DEATH";
  };
  const drawn = races.flatMap((h) => h.racerIds);
  return {
    /** Once drawn, the real numbers: an admin may have changed the races by hand. */
    cut: races.length ? { through: field.filter((r) => !inRace(r.id)).length, races: races.length, suddenDeath: drawn.length } : c,
    rows: field.map((r, i) => ({ racerId: r.id, ms: r.ms, by: "by" in r ? (r.by as string | null) : null, status: status(r.id, i, r.ms) })),
    missing: field.filter((r) => r.ms === null).length,
    races: races.length,
    /** Different people are in it than the times say: they changed since, or an admin edited it. */
    stale: races.length > 0 && (drawn.length !== slowest.length || slowest.some((id) => !drawn.includes(id))),
  };
}
