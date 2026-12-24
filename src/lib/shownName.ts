// How people's names are shown to everyone: the name they chose on Me, exactly as typed, or else
// "Aoife Murphy" as "Aoife M.". Admin screens keep the official names.
import { racerLabel } from "./racing";

const fold = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f'’.]/g, "").toLowerCase();
const whole = (name: string) => fold(name).replace(/\s+/g, " ").trim();

/** First name, the start of the surname that always shows ("O'" and "B" of O'Brien), and the rest of it. */
function split(name: string) {
  const words = name.trim().split(/\s+/);
  const last = words[words.length - 1].replace(/\.$/, "");
  const m = /^(O['’])?(\p{L})(.*)$/u.exec(last);
  return words.length > 1 && m ? { first: words[0], o: m[1] ?? "", rest: m[2] + m[3] } : null;
}

/**
 * A shortener for this group of people. One letter of the surname, and more wherever two different
 * people would look the same: Will Anderson and Will Allen are "Will An." and "Will Al.".
 * One-word names stay as they are, and a test run's "T: " stays in front.
 */
export function nameShortener(names: string[]): (name: string) => string {
  const people = new Map(names.map((n) => [whole(n), split(n)]));
  const cache = new Map<string, string>();
  const shorten = (name: string): string => {
    if (name.startsWith("T: ")) return `T: ${shorten(name.slice(3))}`;
    const me = split(name);
    if (!me) return name;
    const id = whole(name);
    const others = [...people].filter(([k, p]) => k !== id && p && fold(p.first) === fold(me.first) && !!p.o === !!me.o).map(([, p]) => fold(p!.rest));
    const letters = [...me.rest];
    let n = 1;
    while (n < letters.length && others.some((o) => o.startsWith(fold(letters.slice(0, n).join(""))))) n++;
    const start = letters.slice(0, n).join("");
    if (others.includes(fold(me.rest))) return name; // the same but for a middle name
    const upper = start[0].toUpperCase() + start.slice(1);
    return `${me.first} ${me.o}${upper}${n === letters.length && n > 1 ? "" : "."}`;
  };
  return (name) => {
    let s = cache.get(name);
    if (s === undefined) cache.set(name, (s = shorten(name)));
    return s;
  };
}

export const CHOSEN_NAME_MAX = 16;

type Account = { displayName: string; chosenName: string | null };

/** The one place that decides what an account or a racer is called. */
export function shownNames(users: { displayName: string }[], racers: { name: string }[]) {
  const short = nameShortener([...users.map((u) => u.displayName), ...racers.map((r) => r.name)]);
  return {
    short,
    person: (u: Account) => u.chosenName ?? short(u.displayName),
    /** `account` is the approved account linked to the racer, if there is one. */
    racer: (r: { name: string; pretend: boolean }, account?: { chosenName: string | null } | null) => account?.chosenName ?? short(racerLabel(r)),
  };
}

/** A typed name tidied up: single spaces, nothing invisible. */
export const tidyName = (typed: string) => typed.normalize("NFC").replace(/[\p{C}\s]+/gu, " ").trim();
