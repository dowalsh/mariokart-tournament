import { describe, expect, it } from "vitest";
import { isStale, pickWiis, wiiNames } from "./wii";

describe("wiiNames", () => {
  it("uses the names from settings", () => {
    expect(wiiNames({ wii1Name: "Big TV", wii2Name: " Small TV " })).toEqual({ WII1: "Big TV", WII2: "Small TV", WII3: "Wii 3" });
  });
  it("falls back per Wii when a name is blank", () => {
    expect(wiiNames({ wii1Name: "", wii2Name: "Small TV" })).toEqual({ WII1: "Wii 1", WII2: "Small TV", WII3: "Wii 3" });
    expect(wiiNames({ wii1Name: "  ", wii3Name: "Fun Wii" })).toEqual({ WII1: "Wii 1", WII2: "Wii 2", WII3: "Fun Wii" });
  });
});

describe("isStale", () => {
  const now = Date.parse("2026-12-28T20:10:00Z");
  const race = (wiiSlot: string, approvedAt: string | null, state = "APPROVED") => ({ wiiSlot, approvedAt, state });
  it("clears a result after 2 minutes on a Wii the round isn't using", () => {
    expect(isStale(race("WII3", "2026-12-28T20:08:00Z"), ["WII1", "WII2"], now)).toBe(true);
    expect(isStale(race("WII3", "2026-12-28T20:08:01Z"), ["WII1", "WII2"], now)).toBe(false);
  });
  it("leaves the round's own Wiis, and races that aren't approved", () => {
    expect(isStale(race("WII3", "2026-12-28T20:00:00Z"), ["WII1", "WII2", "WII3"], now)).toBe(false);
    expect(isStale(race("WII3", null, "LOCKED"), ["WII1"], now)).toBe(false);
    expect(isStale(race("DONE", "2026-12-28T20:00:00Z"), ["WII1"], now)).toBe(false);
  });
});

it("pickWiis tidies a choice of Wiis", () => expect(pickWiis(["WII3", "WII1", "WII1", "DONE"])).toEqual(["WII1", "WII3"]));
