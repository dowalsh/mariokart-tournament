import { raceNames, roundLabel } from "./raceName";
import { beforeNight } from "./phase";
import type { Wii } from "./wii";

type Race = { id: string; label: string; state: string; wiiSlot: string };
type Round = { number: number; label: string; status: string; heats: { id: string; number: number; state: string }[] };
type Night = {
  status: string;
  trialTrack: string;
  trial: { missing: number; timed: number; suddenDeathRaces: number };
  suddenDeath: Round | null;
  rounds: Round[];
  /** Every published race, custom ones too. */
  races: Race[];
  queued: number;
  /** The Wiis this round uses. */
  wiis: Wii[];
  wiiNames: Record<Wii, string>;
};

/** Where each step is done: a tab in Admin, and the card on it. */
export type Place = "phase" | "track" | "suddenDeath" | "nextRound" | "wiis" | "nightOver" | "times" | "results";
/** `to` is missing when there's nothing to do but wait. */
export type NextUp = { text: string; to?: Place };

/** The next step in the night's order of operations, for the hint on Admin's To do. Null once it's over. */
export function nextUp(n: Night): NextUp | null {
  if (n.status === "NIGHT_OVER") return null;
  if (n.status === "PRE_EVENT") return { text: "Start the night", to: "phase" };

  const tentative = n.races.find((r) => r.state === "TENTATIVE");
  if (tentative) return { text: `Approve the ${tentative.label} result`, to: "results" };
  const wii = n.wiis.find((s) => n.races.some((r) => r.wiiSlot === s && r.state === "APPROVED"));
  if (wii && n.queued > 0) return { text: `Load the next race on ${n.wiiNames[wii]}`, to: "wiis" };

  const published = n.rounds.filter((r) => r.status === "PUBLISHED");
  const last = published[published.length - 1];
  // Round 1 out but the heats not open: only from before publishing did both.
  if (last && beforeNight(n.status)) return { text: "Open the heats", to: "phase" };

  const waitingOn = (names: string[]) => ({ text: `Waiting on ${names.length > 3 ? `${names.length} races` : names.join(", ")}` });
  const running = (r: Round) => {
    const names = raceNames(r);
    return r.heats.filter((h) => h.state !== "APPROVED").map((h) => names.get(h.id)!);
  };
  const draft = n.rounds.find((r) => r.status === "DRAFT");

  if (!last) {
    const sd = n.suddenDeath;
    if (sd?.status === "PUBLISHED" && running(sd).length) return waitingOn(running(sd));
    if (draft) return { text: `Publish ${draft.label}`, to: "nextRound" };
    if (sd?.status === "DRAFT") return { text: "Publish sudden death", to: "suddenDeath" };
    if (!n.trialTrack && n.trial.timed === 0) return { text: "Name the time trial track", to: "track" };
    if (n.trial.missing > 0) return { text: `Get the last times in (${n.trial.missing} to go)`, to: "times" };
    if (!sd && n.trial.suddenDeathRaces > 0) return { text: "Draw sudden death", to: "suddenDeath" };
    return { text: "Draw Round 1", to: "nextRound" };
  }
  if (running(last).length) return waitingOn(running(last));
  if (draft) return { text: `Publish ${draft.label}`, to: "nextRound" };
  if (last.heats.length > 1) return { text: `Draw ${roundLabel(Math.ceil(last.heats.length / 2), last.number + 1)}`, to: "nextRound" };
  const others = n.races.filter((r) => r.state !== "APPROVED").map((r) => r.label);
  return others.length ? waitingOn(others) : { text: "End the night", to: "nightOver" };
}
