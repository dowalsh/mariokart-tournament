// Racer stats from past tournaments: Kart IQ, experience and badges. Pure
// functions, so the numbers always agree with the results they come from.

export type Tournament = { year: number; racers: number; estimated: boolean };
export type Placing = { racerId: string; year: number; place: number };

/**
 * How much each tournament counts, newest first: each half of the one after it, and the oldest two the same, so they
 * add up to 1. Every tournament counts, however old. A new one halves all the others alike, so Kart IQ never moves
 * for someone who missed it.
 */
export const weights = (tournaments: number) =>
  Array.from({ length: tournaments }, (_, i) => 0.5 ** Math.min(i + 1, Math.max(1, tournaments - 1)));

export const LEVELS = ["Rookie", "N-Plates", "Regular", "Pro", "Veteran", "Legend"] as const;
export type Level = (typeof LEVELS)[number];

export type Badge =
  | { kind: "champion" | "finalist"; years: number[] }
  | { kind: "crown" | "improved" | "unimproved" };

/** Kart IQ as it stood after a tournament. `year` is null for a number an admin has set since. */
export type IqPoint = { year: number | null; kartIq: number; raced: boolean };

export type RacerStats = {
  kartIq: number | null; // whole number, for showing
  kartIqExact: number | null; // for sorting and ratings
  appearances: number;
  level: Level;
  lastYear: number | null; // place in the latest past tournament
  results: { year: number; place: number | null; racers: number }[]; // newest first
  badges: Badge[];
  moved: number | null; // how far the latest tournament moved it, if they raced it and had raced before
  history: IqPoint[]; // oldest first, from the first year they raced
};

/**
 * One year's score: the share of the other racers you beat, out of 100 and
 * rounded up. Racers on the same place get the middle of the places they share
 * (5th with the next at 9th counts as 6.5).
 */
export function yearScore(place: number, places: number[], racers: number): number {
  if (racers < 2) return 100;
  const next = Math.min(...places.filter((p) => p > place), racers + 1);
  const middle = (place + Math.max(place, next - 1)) / 2;
  const share = (100 * (racers - middle)) / (racers - 1);
  return Math.max(0, Math.ceil(Number(share.toFixed(6))));
}

// The rule until MK26. Its most improved and unimproved were called with these on the night, so they stay as called.
const WEIGHTS_TO_MK26 = [0.5, 0.25, 0.125, 0.0625, 0.0625];

/** Weighted average of yearly scores, one for every tournament, newest first. Missed years (null) drop out and the rest scale up. */
export function kartIq(scores: (number | null)[], by = weights(scores.length)): number | null {
  let sum = 0;
  let weight = 0;
  by.forEach((w, i) => {
    const s = scores[i];
    if (s == null) return;
    sum += w * s;
    weight += w;
  });
  return weight ? sum / weight : null;
}

/** Where someone with no past results starts, for the odds. */
export const NEW_KART_IQ = 40;
export const MAX_KART_IQ = 100;

/**
 * The number that sets the odds, on the Kart IQ scale. For anyone who has raced it's their Kart IQ (an admin's own
 * number, else past results). A new racer has no Kart IQ, so it's the odds rating an admin gave them, else 40.
 */
export const oddsNumber = (r: { kartIqSet: number | null; oddsRating: number | null }, worked: number | null | undefined) =>
  worked == null ? r.oddsRating ?? NEW_KART_IQ : r.kartIqSet ?? worked;

/** Weight in the opening odds, from Kart IQ. A newcomer's 40 is 7.4. */
export const ratingFromKartIq = (iq: number) => Math.round(Math.exp(iq / 20) * 10) / 10;

export const NEW_RACER: RacerStats = {
  kartIq: null, kartIqExact: null, appearances: 0, level: "Rookie", lastYear: null, results: [], badges: [], moved: null, history: [],
};

/** Stats for everyone who has raced before, by racer id. */
export function pastStats(tournaments: Tournament[], placings: Placing[]): Map<string, RacerStats> {
  const ts = tournaments.slice().sort((a, b) => b.year - a.year);
  const placesIn = new Map(ts.map((t) => [t.year, placings.filter((p) => p.year === t.year).map((p) => p.place)]));
  const latest = ts[0]?.year;
  const out = new Map<string, RacerStats>();
  const change: { id: string; by: number }[] = [];
  for (const id of new Set(placings.map((p) => p.racerId))) {
    const mine = new Map(placings.filter((p) => p.racerId === id).map((p) => [p.year, p.place]));
    const scores = ts.map((t) => {
      const place = mine.get(t.year);
      return place == null ? null : yearScore(place, placesIn.get(t.year)!, t.racers);
    });
    const exact = kartIq(scores);
    const rule = latest <= 2026 ? WEIGHTS_TO_MK26 : undefined;
    const [after, before] = [kartIq(scores, rule), kartIq(scores.slice(1), rule)]; // with and without the latest tournament
    const moved = after !== null && before !== null && mine.has(latest) ? after - before : null;
    if (moved !== null) change.push({ id, by: moved });
    const yearsWhere = (ok: (place: number) => boolean) =>
      ts.filter((t) => mine.has(t.year) && ok(mine.get(t.year)!)).map((t) => t.year).reverse();
    const [won, finals] = [yearsWhere((p) => p === 1), yearsWhere((p) => p <= 4)];
    const badges: Badge[] = [];
    if (won.includes(latest)) badges.push({ kind: "crown" });
    if (won.length) badges.push({ kind: "champion", years: won });
    if (finals.length) badges.push({ kind: "finalist", years: finals });
    const appearances = ts.filter((t) => mine.has(t.year)).length;
    out.set(id, {
      kartIq: exact === null ? null : Math.round(exact),
      kartIqExact: exact,
      appearances,
      level: LEVELS[Math.min(appearances, LEVELS.length - 1)],
      lastYear: mine.get(latest) ?? null,
      results: ts.map((t) => ({ year: t.year, place: mine.get(t.year) ?? null, racers: t.racers })),
      badges,
      moved,
      // The same sum as today's Kart IQ, using only the tournaments up to each year.
      history: ts
        .flatMap((t, i) => {
          const iq = kartIq(scores.slice(i));
          return iq === null ? [] : [{ year: t.year, kartIq: iq, raced: mine.has(t.year) }];
        })
        .reverse(),
    });
  }
  const most = Math.max(0, ...change.map((c) => c.by));
  const least = Math.min(0, ...change.map((c) => c.by));
  for (const c of change) {
    if (c.by > 0 && c.by === most) out.get(c.id)!.badges.push({ kind: "improved" });
    if (c.by < 0 && c.by === least) out.get(c.id)!.badges.push({ kind: "unimproved" });
  }
  return out;
}

/**
 * This year's most improved and most unimproved, by the same rule as the badges: this year's places count as the
 * newest tournament, and it goes by how far that moves each returning racer's Kart IQ. Ties share it.
 */
export function thisYearsImproved(tournaments: Tournament[], placings: Placing[], year: number, ranking: { racerId: string; place: number }[]) {
  const stats = pastStats(
    [...tournaments.filter((t) => t.year < year), { year, racers: ranking.length, estimated: false }],
    [...placings.filter((p) => p.year < year), ...ranking.map((r) => ({ ...r, year }))],
  );
  const holders = (kind: "improved" | "unimproved") => {
    const racerIds = [...stats].filter(([, s]) => s.badges.some((b) => b.kind === kind)).map(([id]) => id);
    if (!racerIds.length) return null;
    return { racerIds, by: Math.round(stats.get(racerIds[0])!.moved!) };
  };
  return { most: holders("improved"), least: holders("unimproved") };
}

/** The past results CSV: "name,2024,2025", a "Total racers" row, then a row of places per racer. */
export function parsePastCsv(csv: string):
  | { tournaments: Tournament[]; racers: { name: string; places: { year: number; place: number }[] }[] }
  | { error: string } {
  const rows = csv
    .split(/\r?\n/)
    .map((l) => l.split(",").map((c) => c.trim().replace(/^"|"$/g, "")))
    .filter((r) => r.some(Boolean));
  const years = (rows[0] ?? []).slice(1).map(Number);
  if (!years.length || years.some((y) => !Number.isInteger(y) || y < 2000 || y > 2100) || new Set(years).size !== years.length)
    return { error: "The first row must be: name, then a year for each tournament." };
  const totals = rows.find((r) => /^total racers$/i.test(r[0]));
  if (!totals) return { error: 'Add a "Total racers" row.' };
  const tournaments: Tournament[] = [];
  for (const [i, year] of years.entries()) {
    const raw = totals[i + 1] ?? "";
    const racers = Number(raw.replace("~", ""));
    if (!Number.isInteger(racers) || racers < 2) return { error: `Total racers for ${year} should be a number above 1.` };
    tournaments.push({ year, racers, estimated: raw.startsWith("~") });
  }
  const racers: { name: string; places: { year: number; place: number }[] }[] = [];
  for (const r of rows.slice(1)) {
    if (r === totals) continue;
    const name = r[0].slice(0, 40);
    if (!name) return { error: "Every row needs a name." };
    if (r.length > years.length + 1) return { error: `${name} has more places than there are years.` };
    const places: { year: number; place: number }[] = [];
    for (const [i, t] of tournaments.entries()) {
      const raw = r[i + 1] ?? "";
      if (!raw || raw === "-") continue;
      const place = Number(raw);
      if (!Number.isInteger(place) || place < 1 || place > t.racers) return { error: `${name}'s place in ${t.year} should be 1 to ${t.racers}, or blank.` };
      places.push({ year: t.year, place });
    }
    racers.push({ name, places });
  }
  if (!racers.length) return { error: "No racers found." };
  return { tournaments, racers };
}
