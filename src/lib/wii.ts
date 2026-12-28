export const WIIS = ["WII1", "WII2", "WII3"] as const;
export type Wii = (typeof WIIS)[number];
export const isWii = (slot: string | null | undefined): slot is Wii => (WIIS as readonly string[]).includes(slot ?? "");

export const WII_NAME_MAX = 16;

/** What people see each Wii called: the names from Admin > Night > Settings, or "Wii 1" and so on when blank. */
export function wiiNames(ev: { wii1Name?: string | null; wii2Name?: string | null; wii3Name?: string | null }): Record<Wii, string> {
  return { WII1: ev.wii1Name?.trim() || "Wii 1", WII2: ev.wii2Name?.trim() || "Wii 2", WII3: ev.wii3Name?.trim() || "Wii 3" };
}

/** The Wiis ticked when a round is first drawn: all three for Round 1, then only 1 and 2. */
export const defaultWiis = (roundNumber: number): Wii[] => (roundNumber === 1 ? [...WIIS] : ["WII1", "WII2"]);

/** Tidy a choice of Wiis: known ones only, once each, in order. */
export const pickWiis = (slots: readonly string[]): Wii[] => WIIS.filter((s) => slots.includes(s));

/** How long an approved result stays up on a Wii the round isn't using, if nobody taps Done. */
export const RESULT_STAYS_MS = 2 * 60 * 1000;

type Race = { state: string; wiiSlot: string; approvedAt: Date | string | null };
/** A finished race that should come off its Wii by itself. On the round's own Wiis, results wait for someone to tap Done. */
export const isStale = (race: Race, wiisInUse: readonly string[], now = Date.now()) =>
  race.state === "APPROVED" && isWii(race.wiiSlot) && !wiisInUse.includes(race.wiiSlot) && !!race.approvedAt && now - +new Date(race.approvedAt) >= RESULT_STAYS_MS;
