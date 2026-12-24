// The night's phases, in order: pre-event, time trials, live, over.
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

/** Sudden death belongs to the time trials, so it can run before the night starts. */
export const canRace = (status: string, heat: { suddenDeath?: boolean }) =>
  !beforeNight(status) || (status === "SETUP" && !!heat.suddenDeath);

/** What's next before the night starts. Never a clock time: the start tends to shift on the night. */
export const opensText = (rounds: { number: number }[]) =>
  rounds.some((r) => r.number === 1) ? "Betting opens soon" : "Betting opens when the heats are drawn";
