import { describe, expect, it } from "vitest";
import { wiiNames } from "./wii";

describe("wiiNames", () => {
  it("uses the names from settings", () => {
    expect(wiiNames({ wii1Name: "Big TV", wii2Name: " Small TV " })).toEqual({ WII1: "Big TV", WII2: "Small TV" });
  });
  it("falls back per Wii when a name is blank", () => {
    expect(wiiNames({ wii1Name: "", wii2Name: "Small TV" })).toEqual({ WII1: "Wii 1", WII2: "Small TV" });
    expect(wiiNames({ wii1Name: "  " })).toEqual({ WII1: "Wii 1", WII2: "Wii 2" });
  });
});
