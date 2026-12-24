/**
 * Who's racing this year, as shown to everyone. Once Round 1 is published it's
 * whoever is in it. Before that it's whoever has claimed their profile (an
 * approved account linked to the racer).
 */
export function racingCheck(round1: { racerIds: string[] }[] | null): (racer: { id: string; claimed: boolean }) => boolean {
  if (!round1) return (r) => r.claimed;
  const drawn = new Set(round1.flatMap((h) => h.racerIds));
  return (r) => drawn.has(r.id);
}
