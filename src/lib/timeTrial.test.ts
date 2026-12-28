import { expect, it } from "vitest";
import { cut, drawSeeded, plan, formatTime, parseTime, staffPlace, standings, trialView } from "./timeTrial";

const read = (s: string) => {
  const ms = parseTime(s);
  return ms === null ? null : formatTime(ms);
};

it("reads a full time, with or without the punctuation", () => {
  for (const s of ["1:20.859", "120859", "1.20.859", " 1:20,859 "]) expect(read(s)).toBe("1:20.859");
});
it("saves missing digits as 9s, like last year's results", () => {
  const cases = { "1:24.04": "1:24.049", "1:26.9": "1:26.999", "1:28.5XX": "1:28.599", "1:31.xxx": "1:31.999", "1:34": "1:34.999", "2:02": "2:02.999", "12085": "1:20.859", "1:2": "1:29.999", "1": "1:59.999" };
  for (const [typed, saved] of Object.entries(cases)) expect(read(typed)).toBe(saved);
});
it("refuses what can't be a time", () => {
  for (const s of ["", "abc", "1:75.000", "1:5.2", "1208591", "X:20.859", "-120859", "0:00.000"]) expect(read(s)).toBeNull();
});
it("always leaves 32 for the bracket", () => {
  // Dylan's examples: 6 too many = 8 race for 2; 3 too many = 4 race for 1.
  expect(cut(38)).toEqual({ through: 30, races: 2, places: 2, suddenDeath: 8 });
  expect(cut(35)).toEqual({ through: 31, races: 1, places: 1, suddenDeath: 4 });
  // Otherwise the top 2 go through where they can, without adding a race.
  expect(plan(33)).toEqual([{ racers: 3, through: 2 }]);
  expect(plan(34)).toEqual([{ racers: 4, through: 2 }]);
  expect(plan(36)).toEqual([{ racers: 4, through: 2 }, { racers: 4, through: 2 }]);
  expect(plan(37)).toEqual([{ racers: 4, through: 1 }, { racers: 4, through: 2 }]);
  expect(cut(32)).toEqual({ through: 32, races: 0, places: 0, suddenDeath: 0 });
  expect(cut(20)).toEqual({ through: 20, races: 0, places: 0, suddenDeath: 0 });
  for (let n = 33; n <= 90; n++) {
    const c = cut(n);
    expect(c.through + c.places).toBe(32);
    expect(c.through + c.suddenDeath).toBe(n);
    expect(c.suddenDeath).toBeLessThanOrEqual(c.races * 4);
    expect(c.suddenDeath).toBeGreaterThanOrEqual(c.races * 2);
  }
});

const racer = (id: string, ms: number | null, at = 0) => ({ id, name: id, ms, at: ms === null ? null : new Date(at) });
it("ranks fastest first, ties by who was first, no time last", () => {
  expect(standings([racer("none", null), racer("late", 90, 2), racer("slow", 99), racer("early", 90, 1)]).map((r) => r.id)).toEqual(["early", "late", "slow", "none"]);
});
it("puts exactly the racers who could still end up in sudden death in the hotseat", () => {
  const field = (timed: number, n = 38) => Array.from({ length: n }, (_, i) => racer(`r${i}`, i < timed ? 80000 + i : null));
  const hot = (timed: number, n?: number) => trialView(field(timed, n), []).hotseat;
  expect(hot(0)).toEqual([]);
  expect(hot(5)).toEqual(["r0", "r1", "r2", "r3", "r4"]); // 33 to come: any of them could still be caught
  expect(hot(20)).toEqual(["r12", "r13", "r14", "r15", "r16", "r17", "r18", "r19"]);
  expect(hot(38)).toEqual(field(38).slice(30).map((r) => r.id));
  expect(hot(20, 32)).toEqual([]);
  // The best of the hotseat can still be caught; the slowest above it can't.
  const beaten = field(20).map((r) => (r.ms === null ? { ...r, ms: 1, at: new Date(9) } : r));
  const end = trialView(beaten, []);
  expect(end.hotseat).toEqual(hot(20));
});
it("follows the sudden death races once they're drawn", () => {
  const field = Array.from({ length: 35 }, (_, i) => racer(`r${i}`, 80000 + i));
  const before = trialView(field, []);
  expect(before.rows.map((r) => r.status).slice(30)).toEqual(["THROUGH", ...Array(4).fill("SUDDEN_DEATH")]);
  const race = { id: "h", racerIds: ["r31", "r32", "r33", "r34"], through: 1, order: ["r33", "r31", "r32", "r34"] };
  const after = trialView(field, [race]);
  expect(after.rows.map((r) => r.status).slice(31)).toEqual(["OUT", "OUT", "THROUGH", "OUT"]);
  expect(after.stale).toBe(false);
  expect(after.cut).toEqual({ through: 31, races: 1, places: 1, suddenDeath: 4 });
  expect(trialView(field, [{ ...race, racerIds: ["r33", "r34"] }]).cut).toEqual({ through: 33, races: 1, places: 1, suddenDeath: 2 });
  expect(trialView(field, [{ ...race, through: 2 }]).rows.map((r) => r.status).slice(31)).toEqual(["THROUGH", "OUT", "THROUGH", "OUT"]);
  expect(trialView(field.map((r) => (r.id === "r34" ? { ...r, ms: 1 } : r)), [race]).stale).toBe(true);
});

const ids = (n: number) => Array.from({ length: n }, (_, i) => i);
const sizes = (n: number) => { const h = Math.max(1, Math.ceil(n / 4)); return ids(h).map((i) => Math.floor(n / h) + (i < n % h ? 1 : 0)); };
const mix = <T,>(xs: T[]) => { const a = xs.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
it("puts one of the 8 fastest in each heat, and everyone else at random", () => {
  let twoSlowest = 0;
  for (let k = 0; k < 300; k++) {
    const heats = drawSeeded(ids(32), 32, sizes(32), mix);
    for (const h of heats) expect(h.filter((i) => i < 8)).toHaveLength(1);
    if (heats.some((h) => h.filter((i) => i >= 24).length > 1)) twoSlowest++;
  }
  expect(twoSlowest).toBeGreaterThan(200); // the rest are one pot: no spreading out the slowest
});
it("draws everyone once at any size, with whatever times there are", () => {
  for (let n = 2; n <= 32; n++)
    for (const timed of [0, 1, Math.floor(n / 2), n]) {
      const heats = drawSeeded(ids(n), timed, sizes(n), mix);
      expect(heats.map((h) => h.length)).toEqual(sizes(n));
      expect(heats.flat().sort((a, b) => a - b)).toEqual(ids(n));
      if (heats.length > 1) for (const h of heats) expect(h.filter((i) => i < Math.min(timed, heats.length)).length).toBeLessThanOrEqual(1);
    }
});
it("marks the same top seeds as the draw uses", () => {
  const field = Array.from({ length: 35 }, (_, i) => racer(`r${i}`, 80000 + i));
  const top = (v: ReturnType<typeof trialView>) => v.rows.filter((r) => r.top).map((r) => r.racerId);
  expect(top(trialView(field, []))).toEqual(ids(8).map((i) => `r${i}`));
  expect(top(trialView(field.slice(0, 20), []))).toEqual(ids(5).map((i) => `r${i}`)); // 5 heats
  expect(top(trialView(field.slice(0, 4), []))).toEqual([]); // straight to the final
  expect(top(trialView([racer("a", 1), ...ids(8).map((i) => racer(`x${i}`, null))], []))).toEqual(["a"]); // no time, no seed
});

it("puts the expert staff time after everyone who matched or beat it", () => {
  expect(staffPlace([], 134286)).toBe(0);
  expect(staffPlace([134285, 134286, 134287], 134286)).toBe(2);
  expect(staffPlace([140000], 134286)).toBe(0);
  expect(staffPlace([120000, 130000], 134286)).toBe(2);
});
