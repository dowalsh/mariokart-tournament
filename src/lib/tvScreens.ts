// Which screens the TV takes turns showing once the heats are out. Nobody can scroll or click it.
import type { PublicState } from "./state";

export type TvScreen = "WII1" | "WII2" | "BRACKET" | "FINALE";
type Board = {
  event: Pick<PublicState["event"], "status">;
  champion: string | null;
  heats: Pick<PublicState["heats"][number], "wiiSlot">[];
};

export function tvScreens(board: Board): TvScreen[] {
  if (board.event.status === "NIGHT_OVER") return ["FINALE"];
  const wiis = (["WII1", "WII2"] as const).filter((s) => board.heats.some((h) => h.wiiSlot === s));
  // Between rounds the bracket is on its own: it shows who's through, then the next line-up.
  return [...wiis, board.champion ? "FINALE" : "BRACKET"];
}
