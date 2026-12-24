import type { Wii } from "./myRace";

export const WII_NAME_MAX = 16;

/** What people see each Wii called: the names from Admin > Night > Settings, or "Wii 1" / "Wii 2" when blank. */
export function wiiNames(ev: { wii1Name?: string | null; wii2Name?: string | null }): Record<Wii, string> {
  return { WII1: ev.wii1Name?.trim() || "Wii 1", WII2: ev.wii2Name?.trim() || "Wii 2" };
}
