// Which screens the TV takes turns showing once the heats are out. Nobody can scroll or click it.
import type { PublicState } from "./state";

export type TvScreen = "WII1" | "WII2" | "BRACKET" | "THROUGH" | "LINEUP" | "FINALE";
type Board = {
  event: Pick<PublicState["event"], "status">;
  champion: string | null;
  rounds: Pick<PublicState["rounds"][number], "number" | "heatIds">[];
  heats: Pick<PublicState["heats"][number], "id" | "state" | "wiiSlot">[];
};

export function tvScreens(board: Board): TvScreen[] {
  if (board.event.status === "NIGHT_OVER") return ["FINALE"];
  const wiis = (["WII1", "WII2"] as const).filter((s) => board.heats.some((h) => h.wiiSlot === s));
  if (board.champion) return [...wiis, "FINALE"];
  const round = board.rounds[board.rounds.length - 1];
  const states = board.heats.filter((h) => round?.heatIds.includes(h.id)).map((h) => h.state);
  // Between rounds: who's through, until the next round is out.
  if (states.length > 1 && states.every((s) => s === "APPROVED")) return [...wiis, "THROUGH", "BRACKET"];
  // Then the new round's line-up, until its first race starts. Round 1's is the bracket itself.
  if (round?.number > 1 && states.every((s) => s === "OPEN")) return [...wiis, "LINEUP"];
  return [...wiis, "BRACKET"];
}
