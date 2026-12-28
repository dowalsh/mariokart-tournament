import { canRace } from "./phase";
import type { PublicState } from "./state";
import { WIIS, type Wii } from "./wii";

type Heat = Pick<PublicState["heats"][number], "id" | "state" | "wiiSlot" | "lockedAt" | "forWii"> & { racers: { id: string }[]; suddenDeath?: boolean };
type Board = { event: { status: string; wiis: Wii[] }; upNext: string[]; heats: Heat[] };

/** `now`: the heat is on this Wii and hasn't started. `soon`: it's still in Up next. */
export type MyRace = { kind: "now" | "soon"; heatId: string; wii: Wii };

// How far a Wii is from being free, in rough quarters of a race.
const LEFT: Record<string, number> = { APPROVED: 0, TENTATIVE: 1, LOCKED: 3, OPEN: 4 };

/**
 * The racer's next race, for the banner. Queued heats aren't tied to a Wii (each
 * drops onto whichever of the round's Wiis frees up first), so the Wii for `soon` is a best guess:
 * play the queue out from where those Wiis are now. It corrects itself as they move.
 * A custom race waiting for one Wii goes there.
 */
export function myRace(board: Board, racerId: string | null | undefined): MyRace | null {
  if (!racerId || board.event.status === "NIGHT_OVER") return null;
  const mine = (h?: Heat) => !!h && canRace(board.event.status, h) && h.racers.some((r) => r.id === racerId);
  const on = (wii: Wii) => board.heats.find((h) => h.wiiSlot === wii);

  for (const wii of WIIS) {
    const h = on(wii);
    if (h?.state === "OPEN" && mine(h)) return { kind: "now", heatId: h.id, wii };
  }

  const wiis = board.event.wiis.map((wii) => {
    const h = on(wii);
    return { wii, left: h ? LEFT[h.state] ?? 0 : 0, since: h?.lockedAt ? +new Date(h.lockedAt) : Infinity };
  });
  for (const id of board.upNext) {
    // Level? The race that started first should finish first, then the lowest Wii.
    const next = wiis.reduce((a, b) => (b.left < a.left || (b.left === a.left && b.since < a.since) ? b : a));
    if (mine(board.heats.find((h) => h.id === id))) return { kind: "soon", heatId: id, wii: next.wii };
    next.left += 4;
    next.since = Infinity; // its last race hasn't started yet
  }
  const waiting = board.heats.find((h) => h.forWii && h.state === "OPEN" && mine(h));
  return waiting ? { kind: "soon", heatId: waiting.id, wii: waiting.forWii! } : null;
}
