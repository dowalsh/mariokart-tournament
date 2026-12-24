/**
 * The draw: anyone whose approved account is linked to a racer, unless an admin
 * put them in or took them out by hand. In a test run, pretend racers count as
 * signed up. Time trials, sudden death and Round 1 all go by this.
 */
export function inDraw(r: { drawOverride: boolean | null; pretend: boolean; user: { status: string } | null }): boolean {
  return r.drawOverride ?? (r.pretend || r.user?.status === "APPROVED");
}

/** What inDraw needs from the database. */
export const DRAW_USER = { user: { select: { status: true } } } as const;

/** The name to show: "T: Rory" for a pretend racer, so nobody takes a test for the real thing. */
export const racerLabel = (r: { name: string; pretend: boolean }) => (r.pretend ? `T: ${r.name}` : r.name);

/**
 * Who's racing this year, as shown to everyone. Once Round 1 is published it's
 * whoever is in it. Before that it's whoever is in the draw.
 */
export function racingCheck(round1: { racerIds: string[] }[] | null): (racer: { id: string; inDraw: boolean }) => boolean {
  if (!round1) return (r) => r.inDraw;
  const drawn = new Set(round1.flatMap((h) => h.racerIds));
  return (r) => drawn.has(r.id);
}
