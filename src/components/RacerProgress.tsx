"use client";
import Link from "next/link";
import { useState } from "react";
import { finishing } from "@/lib/finishing";
import { ordinal } from "@/lib/format";
import { formatTime } from "@/lib/timeTrial";
import { useBoard } from "@/lib/client";
import type { PublicState } from "@/lib/state";
import { Avatar, FoldArrow } from "./ui";

type Heat = PublicState["heats"][number];

const STATUS: Record<string, [string, string]> = {
  OPEN: ["TO RACE", "text-cyan"], LOCKED: ["RACING", "text-pink"], TENTATIVE: ["TO CONFIRM", "text-orange"],
};

// Plain gold, silver and bronze: the shadowed ones blur at this size.
const TONE = ["text-gold", "text-[#C9C6F0]", "text-orange", "text-muted"];

/** Set a time or raced this year, even if they didn't make the bracket. */
export const racedThisYear = (board: PublicState | undefined, racerId: string) =>
  !!board && (board.timeTrial.rows.some((r) => r.racerId === racerId && r.ms !== null) ||
    board.heats.some((h) => (h.suddenDeath || !h.custom) && h.racers.some((r) => r.id === racerId)));

/** This year so far, from the time trial to going out or winning. Folded to one line of steps; opens to every race in full. */
export function RacerProgress({ racerId }: { racerId: string }) {
  const { data: board } = useBoard();
  const [open, setOpen] = useState(false);
  if (!board) return null;
  const inIt = (h: Heat) => h.racers.some((r) => r.id === racerId);
  const bracket = board.rounds.flatMap((r) => r.heatIds.map((id) => board.heats.find((h) => h.id === id))).filter((h): h is Heat => !!h);
  const races = [...board.heats.filter((h) => h.suddenDeath), ...bracket].filter(inIt);
  const timed = board.timeTrial.rows.filter((r) => r.ms !== null);
  const trialAt = timed.findIndex((r) => r.racerId === racerId);
  const entered = board.timeTrial.rows.some((r) => r.racerId === racerId);
  if (!races.length && !entered) return null;

  const { of, total } = finishing(board);
  const place = of.get(racerId)?.place;
  const last = races[races.length - 1];
  const at = (h: Heat) => (h.state === "APPROVED" && h.result ? h.result.order.indexOf(racerId) : -1);
  const isFinal = (h: Heat) => h.label === "Final";
  const lastAt = last ? at(last) : -1;
  const nextDrawn = last && !last.suddenDeath && last.roundNumber < board.rounds.length;
  const out = lastAt >= 0 && (isFinal(last) || lastAt >= last.through || nextDrawn);
  const [headline, sub] =
    place === 1 ? ["Champion!", `1st of ${total}`]
    : place ? [ordinal(place), `of ${total}`]
    : out ? [`Out in ${last.label}`, "Final place once the round is finished"]
    : last && lastAt >= 0 ? ["Still in", `Through from ${last.label}`]
    : last ? ["Still in", `${last.label}: ${STATUS[last.state][0].toLowerCase()}`]
    : trialAt >= 0 ? ["Time trial", `${ordinal(trialAt + 1)} of ${timed.length} so far`]
    : ["Entered", "No time trial yet"];

  return (
    <section className="rounded-2xl border border-line bg-card">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full flex-col gap-2.5 p-3.5 text-left">
        <span className="flex w-full items-center justify-between">
          <span className="label">MK26 PROGRESS</span>
          <FoldArrow open={open} className="text-muted" />
        </span>
        <span className="flex flex-wrap items-baseline gap-x-2.5">
          <span className={`font-display text-3xl leading-tight ${place && place <= 3 ? TONE[place - 1] : place || out ? "" : "text-go"}`}>{headline}</span>
          <span className="text-sm text-muted">{sub}</span>
        </span>
        {!open && (
          <span className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            {trialAt >= 0 && <Step name="TT" result={ordinal(trialAt + 1)} />}
            {races.map((h) => <Step key={h.id} name={h.suddenDeath ? "SD" : h.label} result={at(h) >= 0 ? ordinal(at(h) + 1) : STATUS[h.state]?.[0].toLowerCase()} />)}
          </span>
        )}
      </button>
      {open && (
        <ol className="flex flex-col gap-3 border-t border-line p-3.5">
          {trialAt >= 0 && (
            <li>
              <Title name="Time trial" note={`${ordinal(trialAt + 1)} of ${timed.length}`} />
              <p className="text-sm"><b className="font-display text-lg tabular-nums">{formatTime(timed[trialAt].ms!)}</b>{board.event.trialTrack && <span className="ml-2 text-muted">{board.event.trialTrack}</span>}</p>
            </li>
          )}
          {races.map((h) => {
            const n = at(h);
            const [note, tone] =
              n < 0 ? STATUS[h.state] ?? ["", ""]
              : isFinal(h) ? (n === 0 ? ["CHAMPION", "text-gold"] : [ordinal(n + 1), "text-muted"])
              : n < h.through ? ["THROUGH", "text-go"] : ["OUT", "text-pink"];
            return (
              <li key={h.id} className="border-t border-line pt-3">
                <Title name={h.label} note={note} tone={tone} />
                {h.track && <p className="mb-1 text-sm text-muted">{h.track}</p>}
                {(n >= 0 ? h.result!.order : h.racers.map((r) => r.id)).map((id, i) => {
                  const r = board.racers.find((x) => x.id === id);
                  return (
                    <div key={id} className={`flex items-center gap-2 py-0.5 text-sm ${id === racerId ? "font-extrabold" : "text-muted"}`}>
                      {n >= 0 && <span className={`w-4 shrink-0 text-center font-display ${TONE[i]}`}>{i + 1}</span>}
                      <Avatar user={r} size={20} />
                      <span className="min-w-0 truncate">{r?.name ?? "?"}</span>
                    </div>
                  );
                })}
                <Link href={`/?heat=${h.id}`} className="mt-1 block text-right text-xs font-bold text-cyan">{n >= 0 ? "See result" : "Go to race"} ›</Link>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function Step({ name, result }: { name: string; result?: string }) {
  return <span className="whitespace-nowrap rounded-md bg-line px-2 py-1"><span className="text-muted">{name}</span> {result}</span>;
}

function Title({ name, note, tone = "text-muted" }: { name: string; note: string; tone?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <h3 className="font-display text-base text-gold">{name.toUpperCase()}</h3>
      <span className={`text-xs font-extrabold tracking-[0.06em] ${tone}`}>{note}</span>
    </div>
  );
}
