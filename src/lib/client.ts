"use client";
import useSWR, { mutate } from "swr";
import type { PublicState } from "./state";

export const fetcher = async (url: string) => {
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw Object.assign(new Error("Request failed"), { status: r.status });
  return r.json();
};

/** Public board data. Polled so every phone updates within 2 seconds (spec 10). */
export function useBoard() {
  return useSWR<PublicState>("/api/state", { refreshInterval: 1500, dedupingInterval: 500 });
}

export type MeData = { signedIn: boolean; accountName?: string | null; me: Awaited<ReturnType<typeof import("./state").getMe>> };
export function useMe() {
  return useSWR<MeData>("/api/me", { refreshInterval: 2000, dedupingInterval: 500 });
}

export class ApiError extends Error {
  data: Record<string, unknown>;
  constructor(message: string, data: Record<string, unknown>) {
    super(message);
    this.data = data;
  }
}

/** Call the single write endpoint, then refresh everything. */
export async function act<T = unknown>(type: string, payload: Record<string, unknown> = {}): Promise<T> {
  const r = await fetch("/api/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, ...payload }),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(data.error ?? "Something went wrong.", data);
  mutate("/api/state");
  mutate("/api/me");
  mutate("/api/admin");
  return data.result as T;
}
