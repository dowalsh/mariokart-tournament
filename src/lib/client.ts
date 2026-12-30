"use client";
import useSWR, { mutate } from "swr";
import type { Comments } from "./comments";
import type { Feed } from "./feed";
import type { Past, PastRaceRow, PastYearRow } from "./past";
import type { PastFact } from "./pastFacts";
import type { RacerRow } from "./racers";
import type { PublicState } from "./state";

export const fetcher = async (url: string) => {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw Object.assign(new Error("Request failed"), { status: r.status });
  return r.json();
};

// Keeps its fetcher: after a write, SWR refreshes a key through whichever hook on it mounted first, which can be this one.
export const NEVER_ASKS = { revalidateOnMount: false, revalidateIfStale: false, revalidateOnFocus: false, revalidateOnReconnect: false } as const;

/**
 * How often to ask again: `ms` in race season, never in post-season (0 is off), so a page left open costs nothing.
 * Goes by the board already loaded, without asking for it. Coming back to a page still refreshes it, which is also
 * how an open page finds out the mode has changed.
 */
export function useEvery(ms: number) {
  const { data } = useSWR<PublicState>("/api/state", NEVER_ASKS);
  return data?.event.mode === "POST_SEASON" ? 0 : ms;
}

/** Public board data. Polled so every phone updates within 2 seconds (spec 10). */
export function useBoard() {
  return useSWR<PublicState>("/api/state", { refreshInterval: useEvery(1500), dedupingInterval: 500 });
}

/** Everyone who has raced or is racing, with past results. Changes rarely. */
export function useRacers() {
  return useSWR<RacerRow[]>("/api/racers", { refreshInterval: useEvery(30000) });
}

/** Bets and their messages, newest first: one heat's thread, your own, or everything. */
export function useFeed(opts: { heatId?: string; mine?: boolean; limit?: number }) {
  const key = opts.mine ? "/api/feed?mine=1" : opts.heatId ? `/api/feed?heat=${encodeURIComponent(opts.heatId)}` : `/api/feed?limit=${opts.limit ?? 50}`;
  return useSWR<Feed>(key, { refreshInterval: useEvery(2000), dedupingInterval: 500, keepPreviousData: !opts.mine });
}

/** Comments on the night and cash-out donations, newest first. */
export function useComments(limit: number) {
  return useSWR<Comments>(`/api/comments?limit=${limit}`, { refreshInterval: useEvery(3000), dedupingInterval: 500, keepPreviousData: true });
}

/** The same for the TV: never a private comment, whoever is signed in there. Only asked for once the night is over. */
export function usePublicComments(on: boolean) {
  return useSWR<Comments>(on ? "/api/comments?public=1&limit=50" : null, { refreshInterval: useEvery(5000), keepPreviousData: true });
}

/** One past year's bracket, or the newest. Changes only when someone loads a new version. */
export function usePast(year: number | null) {
  useBoard(); // nothing else on /past loads it, and useEvery needs the mode
  return useSWR<Past | null>(year ? `/api/past?year=${year}` : "/api/past", { revalidateOnFocus: false, keepPreviousData: true });
}

/** Every past tournament, newest first. */
export const useYears = () => useSWR<PastYearRow[]>("/api/years", { revalidateOnFocus: false });

/** One racer's past races, or the ones at least two of these racers shared. */
export const useRaces = (racerIds: string[]) => useSWR<PastRaceRow[]>(`/api/races?racers=${racerIds.join(",")}`, { revalidateOnFocus: false });

/** Facts from past years about the racers in one race. Only new past results change them. */
export function usePastFacts(racerIds: string[] | undefined) {
  return useSWR<PastFact[]>(racerIds?.length ? `/api/facts?racers=${racerIds.join(",")}` : null, { refreshInterval: useEvery(60000), revalidateOnFocus: false });
}

export type MeData = { signedIn: boolean; accountName?: string | null; me: Awaited<ReturnType<typeof import("./state").getMe>> };
export function useMe() {
  return useSWR<MeData>("/api/me", { refreshInterval: useEvery(2000), dedupingInterval: 500 });
}

export class ApiError extends Error {
  data: Record<string, unknown>;
  constructor(message: string, data: Record<string, unknown>) {
    super(message);
    this.data = data;
  }
}

let refreshing: Promise<unknown> = Promise.resolve();
/** Resolves once the reload after the last write is in (or after 4 s), so spinners stop when the screen is up to date. */
export const refreshed = () => Promise.race([refreshing, new Promise((r) => setTimeout(r, 4000))]);

/** Call the single write endpoint, then refresh everything. */
export async function act<T = unknown>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch("/api/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, ...payload }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.error ?? "Something went wrong.", data);
  refreshing = Promise.allSettled([mutate("/api/state"), mutate("/api/me"), mutate("/api/admin"), mutate("/api/racers"), mutate((k) => typeof k === "string" && (k.startsWith("/api/feed") || k.startsWith("/api/comments")))]);
  return data.result as T;
}
