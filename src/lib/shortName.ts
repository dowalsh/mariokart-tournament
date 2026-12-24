/** A long name cut to fit a tight space: "Maximiliana Fitzgerald" becomes "Maximiliana F.", or just "Maximiliana". */
export function shortName(name: string, max: number): string {
  if (name.length <= max) return name;
  const words = name.trim().split(/\s+/);
  if (words.length < 2) return name;
  const initial = `${words[0]} ${words[words.length - 1][0].toUpperCase()}.`;
  return initial.length <= max ? initial : words[0];
}
