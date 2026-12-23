import type { PublicState } from "./state";

export type Wii = "WII1" | "WII2";
type Heat = Pick<PublicState["heats"][number], "id" | "state" | "wiiSlot" | "lockedAt"> & { racers: { id: string }[] };
type Board = { event: { status: string }; upNext: string[]; heats: Heat[] };

/** `now`: the heat is on this Wii and hasn't started. `soon`: it's still in Up next, `ahead` races away from the front. */
export type MyRace = { kind: "now"; heatId: string; wii: Wii } | { kind: "soon"; heatId: string; wii: Wii; ahead: number };

// How far a Wii is from being free, in rough quarters of a race.
const LEFT: Record<string, number> = { APPROVED: 0, TENTATIVE: 1, LOCKED: 3, OPEN: 4 };

/**
 * The racer's next race, for the banner. Queued heats aren't tied to a Wii (each
 * drops onto whichever frees up first), so the Wii for `soon` is a best guess:
 * play the queue out from where both Wiis are now. It corrects itself as they move.
 */
export function myRace(board: Board, racerId: string | null | undefined): MyRace | null {
  if (!racerId || board.event.status !== "LIVE") return null;
  const mine = (h?: Heat) => !!h?.racers.some((r) => r.id === racerId);
  const on = (wii: Wii) => board.heats.find((h) => h.wiiSlot === wii);

  for (const wii of ["WII1", "WII2"] as const) {
    const h = on(wii);
    if (h?.state === "OPEN" && mine(h)) return { kind: "now", heatId: h.id, wii };
  }

  const wiis = (["WII1", "WII2"] as const).map((wii) => {
    const h = on(wii);
    return { wii, left: h ? LEFT[h.state] ?? 0 : 0, since: h?.lockedAt ? +new Date(h.lockedAt) : Infinity };
  });
  for (const [ahead, id] of board.upNext.entries()) {
    // Level? The race that started first should finish first, then Wii 1.
    const [a, b] = wiis;
    const next = b.left < a.left || (b.left === a.left && b.since < a.since) ? b : a;
    if (mine(board.heats.find((h) => h.id === id))) return { kind: "soon", heatId: id, wii: next.wii, ahead };
    next.left += 4;
    next.since = Infinity; // its last race hasn't started yet
  }
  return null;
}
