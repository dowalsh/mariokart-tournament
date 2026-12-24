/**
 * For a tight space: a shown name that's too long loses its initial, so "Bartholomew O'S." becomes
 * "Bartholomew". A name someone chose is left whole.
 */
export function shortName(name: string, max: number): string {
  if (name.length <= max) return name;
  // A test run's "T: Name": shorten the name, keep the T.
  if (name.startsWith("T: ")) return `T: ${shortName(name.slice(3), max - 3)}`;
  const words = name.trim().split(/\s+/);
  return words.length === 2 && words[1].endsWith(".") ? words[0] : name;
}
