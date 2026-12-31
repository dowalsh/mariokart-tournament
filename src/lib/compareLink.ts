// The address of a comparison: /racers?compare=will-a,peter-l. Names rather than ids, so a shared link says who's in it.
import { plain } from "./names";

type Racer = { id: string; name: string };

const slug = (name: string) => plain(name).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

/** What stands for each racer in the address: their name, or their id where two would look the same. */
function keys(racers: Racer[]): Map<string, string> {
  const names = racers.map((r) => slug(r.name));
  return new Map(racers.map((r, i) => [r.id, names[i] && names.filter((n) => n === names[i]).length === 1 ? names[i] : r.id]));
}

export function comparePath(ids: string[], racers: Racer[]): string {
  const key = keys(racers);
  return `/racers?compare=${ids.map((id) => key.get(id) ?? id).join(",") || "1"}`;
}

/** Who an address is about, by name or id. Anyone it can't find is left out. "1" is comparing with nobody picked yet. */
export function comparedIn(param: string, racers: Racer[], max: number): string[] {
  const key = keys(racers);
  const found = param.split(",").flatMap((x) => racers.find((r) => r.id === x || key.get(r.id) === x.toLowerCase())?.id ?? []);
  return [...new Set(found)].slice(0, max);
}
