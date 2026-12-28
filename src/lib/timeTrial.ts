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
 * Sudden death for this many racers: as few races as possible, up to 4 in each, with the top 2
 * going through wherever that still knocks enough people out. A race of 4 knocks out 2 with 2
 * through, or 3 with 1 through. So 34 racers = 1 race of 4 for 2 places; 35 = 1 race of 4 for 1.
 */
export function plan(racers: number): { racers: number; through: 1 | 2 }[] {
  const tooMany = Math.max(0, racers - BRACKET);
  if (tooMany === 1) return [{ racers: 3, through: 2 }];
  const races = Math.ceil(tooMany / 3);
  const winnerOnly = tooMany - 2 * races;
  return Array.from({ length: races }, (_, i) => ({ racers: 4, through: i < winnerOnly ? 1 : 2 }));
}

/** How many go straight through, and how many race in sudden death for how many places. */
export function cut(racers: number) {
  const races = plan(racers);
  const suddenDeath = races.reduce((s, r) => s + r.racers, 0);
  return { through: racers - suddenDeath, races: races.length, places: races.reduce((s, r) => s + r.through, 0), suddenDeath };
}

type Entry = { id: string; name: string; ms: number | null; at: Date | null };

/** Fastest first. Equal times go to whoever set theirs first. No time yet = last. */
export function standings<T extends Entry>(racers: T[]): T[] {
  return racers.slice().sort(
    (a, b) =>
      (a.ms ?? Infinity) - (b.ms ?? Infinity) || +(a.at ?? 0) - +(b.at ?? 0) || a.name.localeCompare(b.name),
  );
}

/** Where the expert staff time sits in the ranking: how many times are as fast or faster. `times` is fastest first. */
export const staffPlace = (times: number[], staffMs: number) => times.filter((ms) => ms <= staffMs).length;

/** Top seeds: as many as there are Round 1 heats, so 8 with 32 racing. None if it's straight to the final. */
export function seedCount(racers: number): number {
  const heats = Math.ceil(Math.min(BRACKET, racers) / 4);
  return heats > 1 ? heats : 0;
}

/**
 * Draws Round 1: one top seed in each heat, everyone else at random. `ranked` is fastest first, and `timed` is how
 * many of them have a time, as nobody is a top seed without one. Sizes are lib/engine's heatSizes.
 */
export function drawSeeded<T>(ranked: T[], timed: number, sizes: number[], shuffle: (xs: T[]) => T[]): T[][] {
  const top = Math.min(seedCount(ranked.length), timed);
  const rest = shuffle(ranked.slice(top));
  const heats: T[][] = sizes.map(() => []);
  shuffle(ranked.slice(0, top)).forEach((id, i) => heats[i].push(id));
  heats.forEach((h, i) => h.push(...rest.splice(0, sizes[i] - h.length)));
  return heats;
}

export type TrialStatus = "THROUGH" | "SUDDEN_DEATH" | "OUT" | null;
type Race = { id: string; racerIds: string[]; through: number; order: string[] | null }; // order: the approved result

/** The table everyone sees. Once sudden death is drawn, who's in it comes from the races, not the times. */
export function trialView<T extends Entry>(racers: T[], races: Race[]) {
  const field = standings(racers);
  const c = cut(field.length);
  const slowest = field.slice(c.through).map((r) => r.id);
  // The slowest so far, as many as sudden death takes. Everyone faster is sure to be through, whatever
  // times are still to come (unless more people join), so this is exactly who's still at risk.
  const timed = field.filter((r) => r.ms !== null).map((r) => r.id);
  const hotseat = races.length || !c.suddenDeath ? [] : timed.slice(-c.suddenDeath);
  const inRace = (id: string) => races.find((h) => h.racerIds.includes(id));
  const status = (id: string, ms: number | null): TrialStatus => {
    const race = inRace(id);
    if (race) return !race.order ? "SUDDEN_DEATH" : race.order.slice(0, race.through).includes(id) ? "THROUGH" : "OUT";
    if (ms === null) return null;
    return hotseat.includes(id) ? "SUDDEN_DEATH" : "THROUGH";
  };
  const drawn = races.flatMap((h) => h.racerIds);
  const seeds = seedCount(field.length);
  // Can still be knocked off while times are coming in.
  const top = field.filter((r) => r.ms !== null && status(r.id, r.ms) === "THROUGH").slice(0, seeds).map((r) => r.id);
  return {
    /** Once drawn, the real numbers: an admin may have changed the races by hand. */
    cut: races.length ? { through: field.filter((r) => !inRace(r.id)).length, races: races.length, places: races.reduce((s, h) => s + h.through, 0), suddenDeath: drawn.length } : c,
    rows: field.map((r) => ({ racerId: r.id, ms: r.ms, by: "by" in r ? (r.by as string | null) : null, status: status(r.id, r.ms), top: top.includes(r.id) })),
    /** How many top seeds there are once every time is in. */
    seedCount: seeds,
    /** Racer ids, fastest first. Empty once the sudden death races are drawn. */
    hotseat,
    missing: field.filter((r) => r.ms === null).length,
    races: races.length,
    /** Different people are in it than the times say: they changed since, or an admin edited it. */
    stale: races.length > 0 && (drawn.length !== slowest.length || slowest.some((id) => !drawn.includes(id))),
  };
}
