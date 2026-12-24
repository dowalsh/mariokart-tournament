"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, type Admin } from "@/components/Staff";
import { Confirm, StateBadge } from "@/components/ui";
import { TRACK_MAX } from "@/lib/phase";
import type { PublicState } from "@/lib/state";
import { Card } from "./Card";
import { DraftEditor, MoveRacers } from "./Rounds";

/** Draw sudden death, then edit and publish it like a round. On Admin > Races and on the Time Trial page. */
export function SuddenDeathRound({ data, board }: { data: Admin; board: PublicState }) {
  const [reopen, setReopen] = useState(false);
  const [track, setTrack] = useState("");
  const t = board.timeTrial;
  const sd = data.suddenDeath;
  if (!sd && (!t.open || !t.cut.races)) return null;
  if (sd?.status === "DRAFT")
    return <DraftEditor sd key={sd.id + sd.heats.map((h) => h.id + h.racerIds.join() + h.through).join()} draft={sd} data={data} />;
  if (!sd)
    return (
      <Card id="suddenDeath" title="Sudden death">
        <p className="text-sm text-muted">
          {t.missing > 0
            ? `Waiting on ${t.missing} more ${t.missing === 1 ? "time" : "times"}. If someone isn't racing, untick In the draw on their profile.`
            : `The slowest ${t.cut.suddenDeath} are drawn at random into ${t.cut.races === 1 ? "1 race" : `${t.cut.races} races`}, for ${t.cut.places === 1 ? "1 place" : `${t.cut.places} places`} in Round 1. Edit it freely before publishing.`}
        </p>
        {t.missing === 0 && (
          <>
            <label className="label mt-3 block" htmlFor="sdtrack">RACE NAME{t.cut.races > 1 && " (SAME FOR EVERY RACE, OR CHANGE EACH ONE NEXT)"}</label>
            <input id="sdtrack" className="input mt-1" placeholder="e.g. Rainbow Road" maxLength={TRACK_MAX} value={track} onChange={(e) => setTrack(e.target.value)} />
            <Btn className="btn-staff mt-3" onClick={() => quiet(run("suddenDeath", { track }, "Draft ready"))}>Draw sudden death</Btn>
          </>
        )}
      </Card>
    );

  const name = (id: string) => data.racerList.find((r) => r.id === id)?.name ?? "?";
  const views = sd.heats.map((h) => board.heats.find((x) => x.id === h.id));
  const bets = views.reduce((s, h) => s + (h?.betCount ?? 0), 0);
  const started = sd.heats.some((h) => h.state !== "OPEN");
  const done = sd.heats.every((h) => h.state === "APPROVED");
  return (
    <Card id="suddenDeath" title="Sudden death">
      {sd.heats.map((h, i) => (
        <Link key={h.id} href={`/?heat=${h.id}`} className="mb-2 block rounded-xl bg-bg p-3 text-sm">
          <span className="flex items-center justify-between"><span className="font-display text-gold">{(views[i]?.label ?? h.name).toUpperCase()}</span><StateBadge state={h.state} /></span>
          {h.track && <span className="block font-bold">{h.track}</span>}
          <span className="text-muted">{h.racerIds.map(name).join(", ")} · {h.through === 1 ? "1 goes" : "2 go"} through</span>
        </Link>
      ))}
      {t.open && t.stale && !done && <p className="mb-2 text-sm font-bold text-orange">Who&apos;s in it doesn&apos;t match the times. Fine if you changed it yourself.</p>}
      {t.open && (
        <p className="text-sm text-muted">
          {done ? "All raced. Draw Round 1 next, in Admin, Races." : started ? "A race has started, so only the others can change." : "Tap a race to edit it on its own, or take them all back to a draft."}
        </p>
      )}
      {t.open && started && sd.heats.some((h) => h.state === "OPEN") && <div className="mt-3"><MoveRacers sd round={sd} data={data} /></div>}
      {t.open && !started && <Btn className="btn-staff-ghost mt-3 w-full" onClick={() => setReopen(true)}>Edit the draw</Btn>}
      <Confirm
        open={reopen}
        title="Take sudden death back to a draft?"
        body={<>The races come off the Wiis until you publish again{bets > 0 && <>, and <b className="text-orange">{bets} {bets === 1 ? "bet is" : "bets are"} refunded in full</b></>}.</>}
        confirmLabel="Edit the draw"
        onClose={() => setReopen(false)}
        onConfirm={() => quiet(run("reopenSuddenDeath", {}, "Back to a draft").then(() => setReopen(false)))}
      />
    </Card>
  );
}
