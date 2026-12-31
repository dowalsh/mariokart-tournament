// Facts from past years about the people in one race, for the TV: who knocked who out, who beat who in a final.
// Only from what's known. A place that's a guess never decides who beat who, but going through does: the
// line-ups of the next round were written down, even where nobody remembers the order of the race before.
import type { Confidence } from "./pastLayouts";
import { ordinal } from "./format";

export type PastEntry = {
  racerId: string;
  year: number;
  place: number;
  confidence: Confidence;
  trial: { ms: number; exact: boolean } | null;
  finishes: { raceId: string; round: string; place: number | null; through: boolean | null; confidence: Confidence }[];
};

/** `text` has {0} and {1} where the names of racerIds go, so the TV can use the names everyone goes by. */
export type PastFact = { id: string; racerIds: string[]; when: string; text: string };
type Scored = PastFact & { score: number };

const ROUND: Record<string, { name: string; score: number }> = {
  SF: { name: "semi-finals", score: 85 },
  QF: { name: "quarter-finals", score: 80 },
  ELIMINATION: { name: "elimination round", score: 76 },
  HEAT: { name: "heats", score: 70 },
  SUDDEN_DEATH: { name: "sudden death", score: 66 },
};
const OTHER: Record<string, string> = { GROUP: "group stage", QUALIFIER: "qualifiers" };
const inRound = (r: string) => (r === "SUDDEN_DEATH" ? "in sudden death" : `in the ${ROUND[r]?.name ?? OTHER[r]}`);
const times = (n: number) => (n === 2 ? "twice" : `${n} times`);
const list = (years: number[]) => {
  const ys = [...new Set(years)].sort((a, b) => a - b).map(String);
  return ys.length > 1 ? `${ys.slice(0, -1).join(", ")} and ${ys[ys.length - 1]}` : ys[0];
};
const CLOSE_MS = 500;

type Finish = { place: number | null; through: boolean | null; confidence: Confidence };

/** Who finished ahead in a race they shared: 0 or 1, or null if we can't be sure. Going through beats going out, then it's places, but never a guessed one. */
export function ahead(f: Finish, g: Finish): 0 | 1 | null {
  if (f.through !== null && g.through !== null && f.through !== g.through) return f.through ? 0 : 1;
  const sure = (p: Finish) => p.place !== null && (p.confidence === "CONFIRMED" || p.confidence === "LIKELY");
  return sure(f) && sure(g) && f.place !== g.place ? (f.place! < g.place! ? 0 : 1) : null;
}

/** The score between two racers over the races they shared. `unknown`: races where we can't be sure who was ahead. */
export function headToHead(races: { finishes: (Finish & { racerId: string })[] }[], a: string, b: string) {
  const score = { a: 0, b: 0, unknown: 0 };
  for (const r of races) {
    const [f, g] = [a, b].map((id) => r.finishes.find((x) => x.racerId === id));
    if (!f || !g) continue;
    const first = ahead(f, g);
    score[first === null ? "unknown" : first ? "b" : "a"]++;
  }
  return score;
}

type Meeting = { year: number; round: string; ahead: string | null; knockedOut: boolean };

/** Every past race with both of them in it, oldest first. */
function meetings(a: PastEntry[], b: PastEntry[]): Meeting[] {
  const out: Meeting[] = [];
  for (const x of a) for (const y of b) {
    if (x.year !== y.year) continue;
    for (const f of x.finishes) {
      const g = y.finishes.find((o) => o.raceId === f.raceId);
      if (!g) continue;
      const split = f.through !== null && g.through !== null && f.through !== g.through;
      const first = ahead(f, g);
      out.push({ year: x.year, round: f.round, ahead: first === null ? null : [x, y][first].racerId, knockedOut: split && f.round in ROUND });
    }
  }
  return out.sort((p, q) => p.year - q.year);
}

function pairFacts(a: PastEntry[], b: PastEntry[]): Scored[] {
  const [idA, idB] = [a[0].racerId, b[0].racerId];
  const met = meetings(a, b);
  const facts: Scored[] = [];
  const add = (kind: string, first: string, when: string, text: string, score: number) =>
    facts.push({ id: `${kind}:${first}:${first === idA ? idB : idA}:${when}`, racerIds: [first, first === idA ? idB : idA], when, text, score });

  // Finals: the best one for each of them, unless it's one-way traffic.
  const finals = met.filter((m) => m.round === "FINAL" && m.ahead);
  for (const id of [idA, idB]) {
    const won = finals.filter((m) => m.ahead === id);
    if (won.length > 1) add("finals", id, list(won.map((m) => m.year)), `{0} has beaten {1} in the final ${times(won.length)}`, 100);
    else if (won.length) {
      const title = (id === idA ? a : b).some((e) => e.year === won[0].year && e.place === 1);
      add("final", id, String(won[0].year), title ? "{0} beat {1} to win the title" : "{0} finished ahead of {1} in the final", title ? 92 : 78);
    }
  }

  const outs = met.filter((m) => m.knockedOut);
  const [byA, byB] = [idA, idB].map((id) => outs.filter((m) => m.ahead === id));
  if (byA.length && byB.length) {
    const [first, last] = [outs[0], outs[outs.length - 1]];
    if (outs.length === 2) add("revenge", first.ahead!, list([first.year, last.year]), `{0} knocked {1} out in ${first.year}. {1} got revenge in ${last.year}`, 96);
    else {
      const lead = byA.length >= byB.length ? idA : idB;
      const [n, m] = lead === idA ? [byA.length, byB.length] : [byB.length, byA.length];
      add("outs", lead, list(outs.map((o) => o.year)), n === m ? `{0} and {1} have knocked each other out ${times(n)}` : `Knockouts between them: {0} ${n}, {1} ${m}`, 96);
    }
  } else if (outs.length > 1) add("outs", outs[0].ahead!, list(outs.map((o) => o.year)), `{0} has knocked {1} out ${times(outs.length)}`, 94);
  else if (outs.length) add("out", outs[0].ahead!, String(outs[0].year), `{0} knocked {1} out ${inRound(outs[0].round)}`, ROUND[outs[0].round].score);

  // Every other race where one beat the other: both went through, or both went out.
  const rest = met.filter((m) => m.ahead && !m.knockedOut && m.round !== "FINAL");
  const same = (m: Meeting) => `${m.ahead}:${m.round}`;
  for (const key of new Set(rest.map(same))) {
    const of = rest.filter((m) => same(m) === key);
    add(`ahead-${of[0].round}`, of[0].ahead!, list(of.map((m) => m.year)), `{0} finished ahead of {1} ${inRound(of[0].round)}${of.length > 1 ? ` ${times(of.length)}` : ""}`, 50);
  }

  // A clean sweep, only when we know how every race we have between them went.
  if (met.length > 2 && met.every((m) => m.ahead && m.ahead === met[0].ahead))
    add("sweep", met[0].ahead!, list(met.map((m) => m.year)), `{0} finished ahead of {1} in all ${met.length} races we have on record`, 74);

  for (const x of a) {
    const y = b.find((o) => o.year === x.year);
    if (!x.trial?.exact || !y?.trial?.exact) continue;
    const gap = Math.abs(x.trial.ms - y.trial.ms);
    if (gap > CLOSE_MS) continue;
    const text = gap ? `{0} was only ${(gap / 1000).toFixed(3)} seconds faster than {1} in the time trial` : "{0} and {1} set the exact same time in the time trial";
    add("trial", x.trial.ms <= y.trial.ms ? idA : idB, String(x.year), text, 72);
  }
  return facts;
}

function ownFacts(e: PastEntry[], allYears: number[]): Scored[] {
  const id = e[0].racerId;
  const facts: Scored[] = [];
  const add = (kind: string, when: string, text: string, score: number) => facts.push({ id: `${kind}:${id}`, racerIds: [id], when, text, score });
  const sure = e.filter((x) => x.confidence !== "GUESS" && x.confidence !== "UNKNOWN");
  const won = sure.filter((x) => x.place === 1);
  const finals = sure.filter((x) => x.place <= 4);
  if (won.length) add("won", list(won.map((x) => x.year)), won.length > 1 ? `{0} has won the whole thing ${times(won.length)}` : "{0} won the whole thing", won.length > 1 ? 82 : 75);
  if (finals.length > 1 && finals.length > won.length) add("finals", list(finals.map((x) => x.year)), `{0} has made the final ${times(finals.length)}`, 60);
  if (allYears.length > 2 && allYears.every((y) => e.some((x) => x.year === y))) add("always", `${Math.min(...allYears)} to ${Math.max(...allYears)}`, "{0} has never missed a tournament", 40);
  // Their best of any year, so a guess that's better than what we're sure of means saying nothing.
  const best = [...e].sort((x, y) => x.place - y.place || y.year - x.year)[0];
  if (sure.includes(best) && best.place > 1 && best.place <= 8 && finals.length < 2) add("best", String(best.year), `{0}'s best finish so far is ${ordinal(best.place)}`, 30);
  return facts;
}

/** Best first. Everyone's top rivalry comes before anyone's second, so one pair can't fill the screen. */
export function pastFacts(entries: PastEntry[], allYears: number[]): PastFact[] {
  const ids = [...new Set(entries.map((e) => e.racerId))];
  const of = (id: string) => entries.filter((e) => e.racerId === id);
  const groups = [
    ...ids.flatMap((a, i) => ids.slice(i + 1).map((b) => pairFacts(of(a), of(b)))),
    ...ids.map((id) => ownFacts(of(id), allYears)),
  ].map((g) => g.sort((x, y) => y.score - x.score));
  return groups
    .flatMap((g) => g.map((f, turn) => ({ f, turn })))
    .sort((x, y) => x.turn - y.turn || y.f.score - x.f.score)
    .map(({ f: { score: _, ...fact } }) => fact);
}
