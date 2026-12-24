/** A long name cut to fit a tight space: "Maximiliana Fitzgerald" becomes "Maximiliana F.", or just "Maximiliana". */
export function shortName(name: string, max: number): string {
  if (name.length <= max) return name;
  // A test run's "T: Name": shorten the name, keep the T.
  if (name.startsWith("T: ")) return `T: ${shortName(name.slice(3), max - 3)}`;
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return name;
  if (words[words.length - 1].endsWith(".")) return words[0]; // already short, such as "Aisling O'B."
  const initial = `${words[0]} ${words[words.length - 1][0].toUpperCase()}.`;
  return initial.length <= max ? initial : words[0];
}
