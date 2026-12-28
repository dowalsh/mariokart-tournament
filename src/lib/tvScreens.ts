// Which screens the TV takes turns showing once the heats are out. Nobody can scroll or click it.
import type { PublicState } from "./state";

export type TvScreen = "WII1" | "WII2" | "MATCHUPS" | "BRACKET" | "FINALE" | "COMMENTS";
type Board = {
  event: Pick<PublicState["event"], "status">;
  champion: string | null;
  heats: Pick<PublicState["heats"][number], "wiiSlot">[];
};

/** `comments`: someone has commented on the night or donated, so there's something to show. `matchups`: a race still to finish on a Wii has racers who met in past years. */
export function tvScreens(board: Board, comments = false, matchups = false): TvScreen[] {
  if (board.event.status === "NIGHT_OVER") return comments ? ["FINALE", "COMMENTS"] : ["FINALE"];
  const wiis = (["WII1", "WII2"] as const).filter((s) => board.heats.some((h) => h.wiiSlot === s));
  // Between rounds the bracket is on its own: it shows who's through, then the next line-up.
  return [...wiis, ...(matchups ? ["MATCHUPS" as const] : []), board.champion ? "FINALE" : "BRACKET"];
}

/** What an admin can set for how long each TV screen stays up, in seconds. */
export const TV_SECONDS_MIN = 5;
export const TV_SECONDS_MAX = 120;
