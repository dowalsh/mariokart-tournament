import { describe, expect, it } from "vitest";
import { tvScreens } from "./tvScreens";

type State = "OPEN" | "LOCKED" | "TENTATIVE" | "APPROVED";
const board = (rounds: State[][], { wii = 0, status = "LIVE" as const, champion = null as string | null } = {}) => ({
  event: { status: status as "LIVE" | "NIGHT_OVER" },
  champion,
  rounds: rounds.map((r, n) => ({ number: n + 1, heatIds: r.map((_, i) => `${n}-${i}`) })),
  heats: rounds.flatMap((r, n) => r.map((state, i) => ({
    id: `${n}-${i}`, state, wiiSlot: n === rounds.length - 1 && i < wii ? (["WII1", "WII2"] as const)[i] : ("NONE" as const),
  }))),
});

describe("TV screens", () => {
  it("takes turns between the Wiis and the bracket", () => {
    expect(tvScreens(board([["OPEN", "OPEN", "OPEN"]], { wii: 2 }))).toEqual(["WII1", "WII2", "BRACKET"]);
    expect(tvScreens(board([["APPROVED", "LOCKED"]], { wii: 0 }))).toEqual(["BRACKET"]);
  });
  it("shows who's through once a round is finished", () => {
    expect(tvScreens(board([["APPROVED", "APPROVED"]]))).toEqual(["THROUGH", "BRACKET"]);
    expect(tvScreens(board([["APPROVED", "TENTATIVE"]]))).toEqual(["BRACKET"]);
  });
  it("shows the next line-up until its first race starts", () => {
    const heats: State[] = ["APPROVED", "APPROVED", "APPROVED"];
    expect(tvScreens(board([heats, ["OPEN", "OPEN"]], { wii: 2 }))).toEqual(["WII1", "WII2", "LINEUP"]);
    expect(tvScreens(board([heats, ["LOCKED", "OPEN"]], { wii: 2 }))).toEqual(["WII1", "WII2", "BRACKET"]);
  });
  it("ends on the finale, on its own once the night is over", () => {
    expect(tvScreens(board([["APPROVED"]], { wii: 1, champion: "x" }))).toEqual(["WII1", "FINALE"]);
    expect(tvScreens({ ...board([["OPEN"]], { wii: 1 }), event: { status: "NIGHT_OVER" } })).toEqual(["FINALE"]);
  });
  it("copes with nothing published", () => expect(tvScreens(board([]))).toEqual(["BRACKET"]));
});
