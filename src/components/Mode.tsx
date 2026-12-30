"use client";
import { useEffect, useSyncExternalStore } from "react";
import useSWR from "swr";
import { NEVER_ASKS } from "@/lib/client";
import { MODE_KEY } from "@/lib/modeScript";
import type { PublicState } from "@/lib/state";

const never = () => () => {};

/** Post-season or not. Null until we know, on someone's very first visit. */
export function usePostSeason(): boolean | null {
  const { data } = useSWR<PublicState>("/api/state", NEVER_ASKS);
  const last = useSyncExternalStore(never, () => document.documentElement.dataset.mode || null, () => null);
  const mode = data?.event.mode ?? last;
  return mode === null ? null : mode === "POST_SEASON";
}

/** Colours the whole app by mode (see globals.css) and remembers it for next time. */
export function ModeLook() {
  const { data } = useSWR<PublicState>("/api/state", NEVER_ASKS);
  const mode = data?.event.mode;
  useEffect(() => {
    if (!mode) return;
    document.documentElement.dataset.mode = mode;
    try { localStorage.setItem(MODE_KEY, mode); } catch {}
  }, [mode]);
  return null;
}
