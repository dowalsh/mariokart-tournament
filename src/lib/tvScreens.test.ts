import { describe, expect, it } from "vitest";
import { tvScreens } from "./tvScreens";

const board = (wiis: ("WII1" | "WII2")[], champion: string | null = null, status: "LIVE" | "NIGHT_OVER" = "LIVE") => ({
  event: { status },
  champion,
  heats: [...wiis, "NONE" as const].map((wiiSlot) => ({ wiiSlot })),
});

describe("TV screens", () => {
  it("takes turns between the Wiis and the bracket", () => {
    expect(tvScreens(board(["WII1", "WII2"]))).toEqual(["WII1", "WII2", "BRACKET"]);
    expect(tvScreens(board(["WII2"]))).toEqual(["WII2", "BRACKET"]);
  });
  it("fits facts from past years in after the Wiis", () => {
    expect(tvScreens(board(["WII1", "WII2"]), false, true)).toEqual(["WII1", "WII2", "FACTS", "BRACKET"]);
    expect(tvScreens(board([], "x", "NIGHT_OVER"), false, true)).toEqual(["FINALE"]);
  });
  it("stays on the bracket when nothing is on a Wii", () => expect(tvScreens(board([]))).toEqual(["BRACKET"]));
  it("ends on the finale, on its own once the night is over", () => {
    expect(tvScreens(board(["WII1"], "x"))).toEqual(["WII1", "FINALE"]);
    expect(tvScreens(board(["WII1"], "x", "NIGHT_OVER"))).toEqual(["FINALE"]);
  });
  it("takes turns with the comments and donations once the night is over and there are some", () => {
    expect(tvScreens(board([], "x", "NIGHT_OVER"), true)).toEqual(["FINALE", "COMMENTS"]);
    expect(tvScreens(board(["WII1"], "x"), true)).toEqual(["WII1", "FINALE"]);
  });
});
