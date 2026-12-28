import { describe, expect, it } from "vitest";
import { nextUp } from "./nextUp";

type N = Parameters<typeof nextUp>[0];
const base: N = { status: "SETUP", trialTrack: "Rainbow Road", trial: { missing: 0, timed: 36, suddenDeathRaces: 2 }, suddenDeath: null, rounds: [], races: [], queued: 0, wiis: ["WII1", "WII2"], wiiNames: { WII1: "Big TV", WII2: "Wii 2", WII3: "Fun Wii" } };
const round = (number: number, count: number, state: string, status = "PUBLISHED") => ({
  number, status, label: ["Sudden death", "Round 1", "Quarter-finals", "Semi-finals", "Final"][number],
  heats: Array.from({ length: count }, (_, i) => ({ id: `${number}-${i}`, number: i + 1, state })),
});
const text = (n: Partial<N>) => nextUp({ ...base, ...n })?.text;

describe("next up", () => {
  it("walks the night in order", () => {
    expect(text({ status: "PRE_EVENT" })).toBe("Start the night");
    expect(text({ trialTrack: "", trial: { missing: 36, timed: 0, suddenDeathRaces: 2 } })).toBe("Name the time trial track");
    expect(text({ trial: { missing: 3, timed: 33, suddenDeathRaces: 2 } })).toBe("Get the last times in (3 to go)");
    expect(text({})).toBe("Draw sudden death");
    expect(text({ suddenDeath: round(0, 2, "DRAFT", "DRAFT") })).toBe("Publish sudden death");
    expect(nextUp({ ...base, suddenDeath: round(0, 2, "OPEN") })).toEqual({ text: "Waiting on Sudden death A, Sudden death B" });
    const sd = round(0, 2, "APPROVED");
    expect(text({ suddenDeath: sd })).toBe("Draw Round 1");
    expect(text({ suddenDeath: sd, rounds: [round(1, 8, "DRAFT", "DRAFT")] })).toBe("Publish Round 1");
    const live = { status: "LIVE", suddenDeath: sd };
    expect(text({ ...live, rounds: [round(1, 8, "OPEN")] })).toBe("Waiting on 8 races");
    expect(text({ ...live, rounds: [round(1, 8, "APPROVED")] })).toBe("Draw Quarter-finals");
    expect(text({ ...live, rounds: [round(1, 8, "APPROVED"), round(2, 4, "DRAFT", "DRAFT")] })).toBe("Publish Quarter-finals");
    expect(text({ ...live, rounds: [round(2, 4, "APPROVED")] })).toBe("Draw Semi-finals");
    expect(text({ ...live, rounds: [round(3, 2, "APPROVED")] })).toBe("Draw Final");
    expect(text({ ...live, rounds: [round(4, 1, "APPROVED")] })).toBe("End the night");
    expect(nextUp({ ...base, status: "NIGHT_OVER" })).toBeNull();
  });
  it("skips sudden death with 32 or fewer", () => expect(text({ trial: { missing: 0, timed: 30, suddenDeathRaces: 0 } })).toBe("Draw Round 1"));
  it("puts results, then an empty Wii, first", () => {
    const done = { id: "a", label: "Heat A", state: "APPROVED", wiiSlot: "WII1" };
    const rounds = [round(1, 8, "OPEN")];
    // A finished custom race on a Wii the round isn't using won't load the next heat.
    expect(text({ status: "LIVE", rounds, queued: 4, races: [{ ...done, wiiSlot: "WII3" }] })).not.toContain("Fun Wii");
    expect(text({ status: "LIVE", rounds, queued: 4, races: [done, { id: "b", label: "Heat B", state: "TENTATIVE", wiiSlot: "WII2" }] })).toBe("Approve the Heat B result");
    expect(text({ status: "LIVE", rounds, queued: 4, races: [done] })).toBe("Load the next race on Big TV");
    expect(text({ status: "LIVE", rounds, queued: 0, races: [done] })).toBe("Waiting on 8 races");
  });
  it("opens a Round 1 published before the night was started", () => expect(text({ rounds: [round(1, 8, "OPEN")] })).toBe("Open the heats"));
  it("doesn't end the night while a custom race is on", () =>
    expect(text({ status: "LIVE", rounds: [round(4, 1, "APPROVED")], races: [{ id: "x", label: "Tie-breaker", state: "OPEN", wiiSlot: "WII1" }] })).toBe("Waiting on Tie-breaker"));
});
