import { describe, expect, it } from "vitest";
import { myRace } from "./myRace";
import type { Wii } from "./wii";

const heat = (id: string, state: string, wiiSlot: string, lockedAt: string | null = null) =>
  ({ id, state, wiiSlot, lockedAt, racers: [{ id: `r-${id}` }] }) as never;
const board = (heats: never[], upNext: string[] = [], status = "LIVE", wiis: Wii[] = ["WII1", "WII2"]) => ({ event: { status, wiis }, heats, upNext });
const queued = [heat("c", "OPEN", "NONE"), heat("d", "OPEN", "NONE"), heat("e", "OPEN", "NONE")];

describe("myRace", () => {
  it("says now only while the heat is on a Wii and hasn't started", () => {
    expect(myRace(board([heat("a", "OPEN", "WII2")]), "r-a")).toEqual({ kind: "now", heatId: "a", wii: "WII2" });
    for (const s of ["LOCKED", "TENTATIVE", "APPROVED"]) expect(myRace(board([heat("a", s, "WII2")]), "r-a")).toBeNull();
  });
  it("points queued heats at the Wii that should free up first, then alternates", () => {
    const b = board([heat("a", "OPEN", "WII1"), heat("b", "LOCKED", "WII2"), ...queued], ["c", "d", "e"]);
    expect(myRace(b, "r-c")).toEqual({ kind: "soon", heatId: "c", wii: "WII2" });
    expect(myRace(b, "r-d")).toMatchObject({ wii: "WII1" });
    expect(myRace(b, "r-e")).toMatchObject({ wii: "WII2" });
  });
  it("breaks a tie by which race started first", () => {
    const b = board([heat("a", "LOCKED", "WII1", "2026-12-23T20:05:00Z"), heat("b", "LOCKED", "WII2", "2026-12-23T20:00:00Z"), ...queued], ["c"]);
    expect(myRace(b, "r-c")).toMatchObject({ wii: "WII2" });
  });
  it("sends queued heats to all three Wiis only when the round uses them", () => {
    const heats = [heat("a", "OPEN", "WII1"), heat("b", "OPEN", "WII2"), ...queued];
    expect(myRace(board(heats, ["c"], "LIVE", ["WII1", "WII2", "WII3"]), "r-c")).toMatchObject({ kind: "soon", wii: "WII3" });
    expect(myRace(board([...heats, heat("x", "OPEN", "WII3")], ["c"]), "r-c")).toMatchObject({ kind: "soon", wii: "WII1" });
  });
  it("calls racers to a custom race on Wii 3, or tells them it's next there", () => {
    expect(myRace(board([heat("x", "OPEN", "WII3")]), "r-x")).toEqual({ kind: "now", heatId: "x", wii: "WII3" });
    const next = { ...(heat("y", "OPEN", "NONE") as object), forWii: "WII3" } as never;
    expect(myRace(board([heat("x", "LOCKED", "WII3"), next]), "r-y")).toEqual({ kind: "soon", heatId: "y", wii: "WII3" });
  });
  it("calls racers to sudden death during the time trials", () => {
    const sd = { ...(heat("a", "OPEN", "WII1") as object), suddenDeath: true } as never;
    expect(myRace(board([sd], [], "SETUP"), "r-a")).toMatchObject({ kind: "now", wii: "WII1" });
  });
  it("shows nothing to non-racers, racers without a heat, or outside the live night", () => {
    const heats = [heat("a", "OPEN", "WII1")];
    expect(myRace(board(heats), null)).toBeNull();
    expect(myRace(board(heats), "r-z")).toBeNull();
    expect(myRace(board(heats, [], "SETUP"), "r-a")).toBeNull();
    expect(myRace(board(heats, [], "PRE_EVENT"), "r-a")).toBeNull();
    expect(myRace(board(heats, [], "NIGHT_OVER"), "r-a")).toBeNull();
  });
});
