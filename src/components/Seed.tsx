import type { PublicState } from "@/lib/state";

/** What being a top seed means right now. */
export function topSeedText(t: PublicState["timeTrial"]) {
  return `The ${t.seedCount} fastest${t.open && t.missing > 0 ? " so far" : ""}. One goes into each heat, so they can't meet in Round 1.`;
}
