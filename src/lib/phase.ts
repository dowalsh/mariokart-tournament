// The night's phases, in order: pre-event, time trials, live (from when Round 1 is
// published), over.
import type { EventStatus } from "@/generated/prisma/client";

/** Longest name for a track (time trials and sudden death). */
export const TRACK_MAX = 40;

export const PHASE: Record<EventStatus, string> = {
  PRE_EVENT: "Pre-event",
  SETUP: "Time trials",
  LIVE: "Live",
  NIGHT_OVER: "Night over",
};

/** Betting and the bracket's races are still closed. */
export const beforeNight = (status: string) => status === "PRE_EVENT" || status === "SETUP";

/** Sudden death belongs to the time trials, so it can run before the heats are drawn. */
export const canRace = (status: string, heat: { suddenDeath?: boolean }) =>
  !beforeNight(status) || (status === "SETUP" && !!heat.suddenDeath);

/** For before the heats are drawn. Never a clock time: the start tends to shift on the night. */
export const BETTING_OPENS = "Betting opens when the heats are drawn";

/** The final is drawn. Nothing comes after it, so nothing says "Up next" any more. */
export const inFinal = (board: { rounds: { label: string }[] }) => board.rounds[board.rounds.length - 1]?.label === "Final";
