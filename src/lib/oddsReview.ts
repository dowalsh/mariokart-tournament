// What a time trial says about a new racer's odds rating. New racers only: everyone else goes by their Kart IQ.
import { MAX_KART_IQ, NEW_KART_IQ } from "./kartIq";

/** The most a time moves a rating, and the size of a step. */
export const ODDS_STEP = 10;

/** Fastest third of the times: up a step. Slowest third: down a step. The rest, or no time: no change. */
export function trialPoints(ms: number | null | undefined, times: number[]): number {
  if (ms == null || times.length < 3) return 0;
  if (times.filter((t) => t < ms).length < times.length / 3) return ODDS_STEP;
  if (times.filter((t) => t > ms).length < times.length / 3) return -ODDS_STEP;
  return 0;
}

type Rated = { oddsRating: number | null; oddsBefore: number | null; trialPoints: number | null };

/**
 * Where a rating should go, always counted from before the time trial, so publishing twice doesn't add twice.
 * `pending` = no round has been published with it yet and no admin has changed it, or the time has been corrected since.
 */
export function suggestOdds(r: Rated, points: number) {
  const now = r.oddsRating ?? NEW_KART_IQ;
  const pending = points !== (r.trialPoints ?? 0);
  const from = r.trialPoints === null ? now : r.oddsBefore ?? NEW_KART_IQ;
  return { now, before: from, points, pending, suggested: pending ? Math.min(MAX_KART_IQ, Math.max(0, from + points)) : now };
}
