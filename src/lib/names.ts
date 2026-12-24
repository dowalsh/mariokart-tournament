// Spots when a new sign-up is probably a racer who's already on the list under a
// slightly different spelling. It only suggests: the admin always decides.

const words = (name: string) =>
  name
    .normalize("NFD")
    .replace(/[\u0300-\u036f'’.]/g, "") // fadas, O'Brien, initials
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Letters added, dropped or changed to get from a to b. */
function edits(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

/** How far apart two words are (0 = same), or null if they're not alike. */
function wordGap(a: string, b: string): number | null {
  if (a === b) return 0;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 3 && long.startsWith(short)) return 1; // Dan / Daniel
  const d = edits(a, b);
  return short.length >= 3 && d <= (long.length >= 5 ? 2 : 1) ? d : null;
}

/** The same full name, ignoring fadas, capitals, dots and spaces. "Aoife" and "Aoife Murphy" are not the same. */
export const sameName = (a: string, b: string) => words(a).length > 0 && words(a).join("") === words(b).join("");

/** How far apart two names are (0 = same but for fadas, capitals and spaces), or null if not alike. */
export function nameGap(a: string, b: string): number | null {
  const [x, y] = [words(a), words(b)];
  if (!x.length || !y.length) return null;
  if (x.join("") === y.join("")) return 0;
  const first = wordGap(x[0], y[0]);
  // "Niamh" on the list and "Niamh Murphy" on the account: go by the first name.
  if (x.length === 1 || y.length === 1) return first ?? wordGap(x.join(""), y.join(""));
  if (first === null) return null;
  const [p, q] = [x[x.length - 1], y[y.length - 1]];
  const last = (p.length === 1 || q.length === 1) && p[0] === q[0] ? 1 : wordGap(p, q); // Niamh M
  return last === null ? null : first + last;
}

/** Racers whose names look like this one, closest first. */
export function similarRacers<T extends { name: string }>(name: string, racers: T[], max = 3): T[] {
  return racers
    .map((r) => ({ r, gap: nameGap(name, r.name) }))
    .filter((x): x is { r: T; gap: number } => x.gap !== null)
    .sort((a, b) => a.gap - b.gap)
    .slice(0, max)
    .map((x) => x.r);
}

/** For searching: no fadas or capitals. */
export const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f'’]/g, "").toLowerCase().trim();
