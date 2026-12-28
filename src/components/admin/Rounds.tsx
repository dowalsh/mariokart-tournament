"use client";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, type Admin } from "@/components/Staff";
import { toast } from "@/components/Toast";
import { Confirm } from "@/components/ui";
import { useBoard } from "@/lib/client";
import { euro } from "@/lib/format";
import { NEW_KART_IQ, ratingFromKartIq } from "@/lib/kartIq";
import * as L from "@/lib/lmsr";
import { TRACK_MAX } from "@/lib/phase";
import { cameFrom, racesAfter } from "@/lib/progression";
import { raceName, roundLabel } from "@/lib/raceName";
import { BRACKET } from "@/lib/timeTrial";
import { SeedTag } from "@/components/Seed";
import { SlotCode, SlotRows } from "@/components/Slots";
import { Card, FoldCard, FoldList } from "./Card";
import { OddsReview } from "./OddsRating";

/** Which finishers go into each race of the round after `number`, with names once they're known. */
function Path({ data, number, count }: { data: Admin; number: number; count: number }) {
  const { data: board } = useBoard();
  if (!board || count < 2) return null;
  const races = racesAfter(board, number, count);
  const name = (id: string) => data.racerList.find((r) => r.id === id)?.name ?? "?";
  return (
    <div className="mb-3 grid grid-cols-2 gap-2">
      {races.map((race, i) => (
        <div key={i} className="min-w-0 rounded-xl bg-bg p-2.5">
          <div className="mb-1 font-display text-sm text-gold">{raceName({ number: number + 1, count: races.length }, i).toUpperCase()}</div>
          <SlotRows race={race} name={name} />
        </div>
      ))}
    </div>
  );
}

/** Draw the next round, then edit it and publish it. On Admin > Races and on the bracket. */
export function NextRound({ data }: { data: Admin }) {
  const { data: board } = useBoard();
  const noTime = board?.timeTrial.missing ?? 0;
  const draft = data.rounds.find((r) => r.status === "DRAFT");
  const published = data.rounds.filter((r) => r.status === "PUBLISHED");
  const last = published[published.length - 1];
  const next = last && last.heats.length > 1 ? roundLabel(Math.ceil(last.heats.length / 2), last.number + 1) : null;
  return (
    <>
      {draft ? (
        <DraftEditor key={draft.id + draft.heats.map((h) => h.id + h.racerIds.join()).join()} draft={draft} data={data} />
      ) : last && !next ? null : (
        <Card id="nextRound" title={next ? `Next: ${next}` : "Next round"}>
          <p className="mb-3 text-sm text-muted">
            {published.length === 0
              ? "Each heat gets one top seed, the fastest in the time trial, and everyone else ticked In the draw goes in at random. If that's more than 32, it's the 32 who get through the time trials and sudden death. Edit it freely before publishing, which opens betting on every heat."
              : "1st and 2nd go to set races, so A1 is the winner of race A and B2 is second in race B. You can still move anyone before publishing. Every race in the last round must be Approved."}
          </p>
          {last && <Path data={data} number={last.number} count={last.heats.length} />}
          {published.length === 0 && noTime > 0 && <p className="mb-3 text-sm font-bold text-orange">{noTime === 1 ? "1 racer has" : `${noTime} racers have`} no time yet, so the top seeds could still change.</p>}
          <Btn className="btn-staff" onClick={() => quiet(run("draftRound", {}, "Draft ready"))}>{next ? `Set up ${next}` : "Draw Round 1"}</Btn>
        </Card>
      )}
      {last && data.event.status !== "NIGHT_OVER" && (
        <>
          {last.heats.some((h) => h.state === "OPEN") && last.heats.length > 1 && (
            <Card title={`Move racers in ${last.label}`}><MoveRacers round={last} data={data} /></Card>
          )}
          <CancelRound round={last} hasDraft={!!draft} />
        </>
      )}
    </>
  );
}

/** Move people between heats that haven't started. Heats that have are shown but can't change. `sd`: sudden death. */
export function MoveRacers({ round, data, sd }: { round: Admin["rounds"][number]; data: Admin; sd?: boolean }) {
  const { data: board } = useBoard();
  const unit = sd ? "Race" : "Heat";
  // Who's in each heat you've changed. Null = not editing.
  const [edits, setEdits] = useState<Record<string, string[]> | null>(null);
  if (!edits)
    return (
      <>
        <p className="mb-3 text-sm text-muted">Swap people between {unit.toLowerCase()}s that haven&apos;t started. Bets are only refunded on the {unit.toLowerCase()}s you change.</p>
        <Btn className="btn-staff-ghost" onClick={() => setEdits({})}>Move racers</Btn>
      </>
    );
  const heats = round.heats.map((h) => {
    const now = edits[h.id] ?? h.racerIds;
    return { ...h, now, open: h.state === "OPEN", changed: now.length !== h.racerIds.length || now.some((id) => !h.racerIds.includes(id)) };
  });
  const open = heats.filter((h) => h.open);
  const changed = heats.filter((h) => h.changed);
  const name = (id: string) => data.racerList.find((r) => r.id === id)?.name ?? "?";
  const out = data.racerList.filter((r) => r.racing && !heats.some((h) => h.now.includes(r.id)));
  const badSize = (n: number) => n < 2 || n > 4;
  const bets = changed.reduce((s, h) => s + (board?.heats.find((x) => x.id === h.id)?.betCount ?? 0), 0);
  const move = (racerId: string, to: string) =>
    setEdits(Object.fromEntries(open.map((h) => [h.id, [...h.now.filter((x) => x !== racerId || h.id === to), ...(h.id === to && !h.now.includes(racerId) ? [racerId] : [])]])));
  const outLabel = sd ? "Straight through" : `Not in a ${unit.toLowerCase()}`;
  const options = open.map((x) => <option key={x.id} value={x.id}>{x.name}</option>);
  return (
    <>
      <div className="grid gap-2">
        {heats.map((h) => (
          <div key={h.id} className={`rounded-xl bg-bg p-3 ${h.open ? (badSize(h.now.length) ? "ring-2 ring-pink" : "") : "opacity-60"}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-gold">{h.name.toUpperCase()}</span>
              {!h.open && <span className="text-xs font-bold text-muted">{h.state === "APPROVED" ? "Finished" : "Started"}</span>}
              {h.open && badSize(h.now.length) && <span className="text-xs font-bold text-pink">{h.now.length} racers, needs 2 to 4</span>}
            </div>
            {h.now.map((id) => (
              <div key={id} className="mb-1 flex items-center gap-2 text-sm">
                <span className="flex-1 truncate font-bold">{name(id)}</span>
                {h.open && (
                  <select aria-label={`Move ${name(id)}`} className="rounded bg-panel px-1 py-1 text-xs" value={h.id} onChange={(e) => move(id, e.target.value)}>
                    {options}
                    <option value="_out">{outLabel}</option>
                  </select>
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
      {out.length > 0 && (
        <FoldList title={`${outLabel} (${out.length})`}>
          {out.map((r) => (
            <div key={r.id} className="mb-1 flex items-center gap-2 text-sm">
              <span className="flex-1 truncate">{r.name}</span>
              <select aria-label={`Place ${r.name}`} className="rounded bg-panel px-1 py-1 text-xs" value="" onChange={(e) => e.target.value && move(r.id, e.target.value)}>
                <option value="">Add to…</option>
                {options}
              </select>
            </div>
          ))}
        </FoldList>
      )}
      {changed.length > 0 && (
        <p className="mt-3 text-sm text-orange">
          {changed.map((h) => h.name).join(", ")} changed. {bets === 0 ? "No bets to refund." : `${bets === 1 ? "1 bet is" : `${bets} bets are`} refunded in full.`}
        </p>
      )}
      <div className="mt-3 grid grid-cols-2 gap-2">
        <Btn className="btn-staff-ghost" onClick={() => setEdits(null)}>Cancel</Btn>
        <Btn
          className="btn-staff"
          disabled={!changed.length || changed.some((h) => badSize(h.now.length))}
          onClick={() => quiet(run("moveRacers", { roundId: round.id, heats: changed.map((h) => ({ id: h.id, racerIds: h.now })) }, "Racers moved").then(() => setEdits(null)))}
        >
          Save
        </Btn>
      </div>
    </>
  );
}

/** Take the latest published round back to a draft, refunding everything on it. */
function CancelRound({ round, hasDraft }: { round: Admin["rounds"][number]; hasDraft: boolean }) {
  const { data: board } = useBoard();
  const [open, setOpen] = useState(false);
  const bets = round.heats.reduce((s, h) => s + (board?.heats.find((x) => x.id === h.id)?.betCount ?? 0), 0);
  const raced = round.heats.filter((h) => h.state === "APPROVED").length;
  const running = round.heats.filter((h) => h.state === "LOCKED" || h.state === "TENTATIVE").length;
  const count = (n: number) => `${n} ${n === 1 ? "heat" : "heats"}`;
  return (
    <Card title={`Cancel ${round.label}`}>
      <p className="mb-3 text-sm text-muted">Refunds every bet on it and takes it back to a draft, to edit and publish again.</p>
      <Btn className="btn-staff-ghost" onClick={() => setOpen(true)}>Cancel {round.label}</Btn>
      <Confirm
        open={open}
        title={`Cancel ${round.label}?`}
        body={
          <div className="grid gap-2">
            <p>{bets === 0 ? "No bets on it yet." : <><b className="text-orange">{bets === 1 ? "1 bet is" : `${bets} bets are`} refunded in full</b>, fee included.</>} The heats come off the Wiis until you publish again.</p>
            {round.number === 1 && <p>It goes back to time trials until then.</p>}
            {raced > 0 && <p><b className="text-pink">{count(raced)} already finished.</b> Results are thrown away and winnings are taken back, so someone who has spent theirs can go below €0.</p>}
            {running > 0 && <p><b className="text-pink">{count(running)} already started.</b></p>}
            {hasDraft && <p>The draft of the next round is deleted.</p>}
            {(raced > 0 || running > 0) && <p>This can&apos;t be undone.</p>}
          </div>
        }
        confirmLabel="Cancel round"
        cancelLabel="Keep it"
        onClose={() => setOpen(false)}
        onConfirm={() => quiet(run("cancelRound", { roundId: round.id }, `${round.label} is back to a draft, bets refunded`).then(() => setOpen(false)))}
      />
    </Card>
  );
}

export function Risk({ data }: { data: Admin }) {
  const r = data.risk;
  const total = r.draftCents + r.unsettledCents + r.customCents + r.projectedLaterCents;
  const pct = Math.min(100, (total / Math.max(1, r.budgetCents)) * 100);
  return (
    <FoldCard title="Advanced: risk meter">
      <dl className="grid grid-cols-2 gap-y-1 text-sm">
        <dt className="text-muted">Drafts</dt><dd className="text-right font-bold">{euro(r.draftCents)}</dd>
        <dt className="text-muted">Published heats still running</dt><dd className="text-right font-bold">{euro(r.unsettledCents)}</dd>
        <dt className="text-muted">Sudden death and custom races still running</dt><dd className="text-right font-bold">{euro(r.customCents)}</dd>
        <dt className="text-muted">Later rounds (default b, estimate)</dt><dd className="text-right font-bold">{euro(r.projectedLaterCents)}</dd>
        <dt className="text-muted">House result so far</dt><dd className={`text-right font-bold ${r.houseSoFarCents < 0 ? "text-orange" : "text-go"}`}>{euro(r.houseSoFarCents)}</dd>
        <dt className="font-bold">Total vs budget</dt><dd className="text-right font-display">{euro(total)} / {euro(r.budgetCents)}</dd>
      </dl>
      <div className="mt-2 h-3 rounded-full bg-bg p-0.5" role="img" aria-label={`${Math.round(pct)}% of risk budget`}>
        <div className={`h-full rounded-full ${total > r.budgetCents ? "bg-pink" : "bg-go"}`} style={{ width: `${pct}%` }} />
      </div>
    </FoldCard>
  );
}

/** `sd`: a sudden death draft. Whoever isn't in a race goes straight through. */
export function DraftEditor({ draft, data, sd }: { draft: Admin["rounds"][number]; data: Admin; sd?: boolean }) {
  const { data: board } = useBoard();
  const unit = sd ? "Race" : "Heat";
  const from = board ? cameFrom(board, draft.number) : new Map<string, { code: string; race: number }>();
  const later = draft.number > 1;
  // Letters follow the order, so they stay right as races come and go.
  const raceAt = (id: string) => raceName({ number: draft.number, count: heats.length }, heats.findIndex((h) => h.id === id));
  const [heats, setHeats] = useState(draft.heats.map((h) => ({ id: h.id, racerIds: h.racerIds, b: h.b, through: h.through, track: h.track })));
  const [roundB, setRoundB] = useState(draft.heats[0]?.b ?? 10);
  const [extra, setExtra] = useState<{ id: string; name: string; rating: number; kartIq: number; odds: null }[]>([]);
  const list = [...data.racerList, ...extra.filter((x) => !data.racerList.some((r) => r.id === x.id))];
  const name = (id: string) => list.find((r) => r.id === id)?.name ?? "?";
  const placed = new Set(heats.flatMap((h) => h.racerIds));
  const unplaced = list.filter((r) => !placed.has(r.id) && ("racing" in r ? r.racing : true));
  const fromRaces = heats.reduce((s, h) => s + (h.racerIds.length ? h.through : 0), 0);
  const places = unplaced.length + fromRaces;
  // As they'll be once published, suggestions included.
  const ratings = Object.fromEntries(list.map((r) => [r.id, r.odds ? ratingFromKartIq(r.odds.suggested) : r.rating]));
  const rated = (id: string) => {
    const r = list.find((x) => x.id === id);
    const past = data.racerList.find((x) => x.id === id)?.raced;
    return past ? `IQ ${Math.round(r!.kartIq)}` : `New · ${Math.round(r?.odds?.suggested ?? r?.kartIq ?? NEW_KART_IQ)}`;
  };
  const [advanced, setAdvanced] = useState(false);
  const [newName, setNewName] = useState("");
  const [newHeat, setNewHeat] = useState(heats[0]?.id ?? "");
  async function addNew() {
    const r = await run<{ id: string; name: string }>("addRacer", { name: newName }, `${newName.trim()} added to the racer list`);
    if (!r) return;
    setExtra((x) => [...x, { id: r.id, name: r.name, rating: L.DEFAULT_RATING, kartIq: NEW_KART_IQ, odds: null }]);
    if (newHeat) move(r.id, newHeat);
    setNewName("");
  }
  const wc = (h: { racerIds: string[]; b: number }) =>
    h.racerIds.length < 2 ? 0 : L.worstCaseFromRatings(h.b, h.racerIds.map((id) => ratings[id] ?? L.DEFAULT_RATING)) * 100;
  const roundRisk = heats.reduce((s, h) => s + wc(h), 0);

  function move(racerId: string, toHeatId: string) {
    setHeats((hs) =>
      hs.map((h) => ({
        ...h,
        racerIds: h.id === toHeatId ? [...h.racerIds.filter((x) => x !== racerId), racerId] : h.racerIds.filter((x) => x !== racerId),
      })),
    );
  }
  const save = () => run("saveDraft", { roundId: draft.id, heats: heats.map(({ id, racerIds, b, through, track }) => ({ id, racerIds, b, through, track })) });

  return (
    <Card id={sd ? "suddenDeath" : "nextRound"} title={sd ? "Draft: sudden death" : `Draft: ${draft.label}`}>
      <OddsReview racers={data.racerList.filter((r) => placed.has(r.id))} />
      {!sd && (
        <p className="mb-3 text-sm text-muted">
          {later
            ? "A1 is the winner of race A in the last round, B2 is second in race B. An orange code means they've been moved from their set race."
            : "Each heat gets one top seed ⚡. Everyone else is drawn at random."}
        </p>
      )}
      <div className="grid gap-2">
        {heats.map((h) => (
          <div key={h.id} className={`rounded-xl bg-bg p-3 ${h.racerIds.length > 4 ? "ring-2 ring-pink" : ""}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-gold">{raceAt(h.id).toUpperCase()}</span>
              {sd && (
                <select
                  aria-label={`How many go through from ${raceAt(h.id)}`}
                  className="rounded bg-panel px-1 py-1 text-xs font-bold text-orange"
                  value={h.through}
                  onChange={(e) => setHeats((hs) => hs.map((x) => (x.id === h.id ? { ...x, through: Number(e.target.value) } : x)))}
                >
                  <option value={1}>Winner goes through</option>
                  <option value={2}>Top 2 go through</option>
                </select>
              )}
              {advanced && <label className="flex items-center gap-1 text-xs text-muted">
                b
                <input
                  className="input h-8 !w-16 py-0 text-sm"
                  type="number"
                  value={h.b}
                  onChange={(e) => setHeats((hs) => hs.map((x) => (x.id === h.id ? { ...x, b: Number(e.target.value) } : x)))}
                />
              </label>}
            </div>
            {sd && (
              <input
                aria-label={`Race name for ${raceAt(h.id)}`}
                className="input mb-2 h-10 py-1 text-sm"
                placeholder="Race name, e.g. Rainbow Road"
                maxLength={TRACK_MAX}
                value={h.track}
                onChange={(e) => setHeats((hs) => hs.map((x) => (x.id === h.id ? { ...x, track: e.target.value } : x)))}
              />
            )}
            {h.racerIds.map((id) => (
              <div key={id} className="mb-1 flex items-center gap-2 text-sm">
                {later && <SlotCode code={from.get(id)?.code ?? "–"} odd={from.get(id)?.race !== heats.indexOf(h)} className="text-sm" />}
                {board && draft.number === 1 && <SeedTag board={board} id={id} />}
                <span className="flex-1 truncate font-bold">{name(id)} <span className="text-xs text-dim">{rated(id)}</span></span>
                <select
                  aria-label={`Move ${name(id)}`}
                  className="rounded bg-panel px-1 py-1 text-xs"
                  value={h.id}
                  onChange={(e) => (e.target.value === "_out" ? setHeats((hs) => hs.map((x) => ({ ...x, racerIds: x.racerIds.filter((r) => r !== id) }))) : move(id, e.target.value))}
                >
                  {heats.map((x) => <option key={x.id} value={x.id}>{raceAt(x.id)}</option>)}
                  <option value="_out">{sd ? "Straight through" : "Remove"}</option>
                </select>
              </div>
            ))}
            <div className="mt-1 text-xs text-dim">{h.racerIds.length} racers{advanced && ` · worst case ${euro(Math.round(wc(h)))}`}</div>
          </div>
        ))}
      </div>
      {unplaced.length > 0 && (
        <FoldList title={`${sd ? "Straight through" : "Racers not in a heat"} (${unplaced.length})`} warn={!sd}>
          {unplaced.map((u) => (
            <div key={u.id} className="mb-1 flex items-center gap-2 text-sm">
              <span className="flex-1">{u.name}</span>
              <select aria-label={`Place ${u.name}`} className="rounded bg-panel px-1 py-1 text-xs" defaultValue="" onChange={(e) => e.target.value && move(u.id, e.target.value)}>
                <option value="">Add to…</option>
                {heats.map((x) => <option key={x.id} value={x.id}>{raceAt(x.id)}</option>)}
              </select>
            </div>
          ))}
        </FoldList>
      )}
      {sd && (
        <p className={`mt-3 text-sm font-bold ${places > BRACKET ? "text-pink" : "text-muted"}`}>
          {unplaced.length} straight through + {fromRaces} from sudden death = {places} of {BRACKET} places{places > BRACKET && ". Put more racers in sudden death, or send fewer through"}.
        </p>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-bg p-3">
        <input aria-label="New racer name" className="input h-9 flex-1 py-1 text-sm" placeholder="Someone new? Type their name" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <select aria-label={`Into ${unit.toLowerCase()}`} className="rounded bg-panel px-1 py-2 text-xs" value={newHeat} onChange={(e) => setNewHeat(e.target.value)}>
          {heats.map((x) => <option key={x.id} value={x.id}>{raceAt(x.id)}</option>)}
        </select>
        <Btn className="btn-staff h-9 text-sm" disabled={!newName.trim()} onClick={() => quiet(addNew())}>Add</Btn>
      </div>
      {draft.number === 1 && heats.length > 1 && (
        <FoldList title={`Where 1st and 2nd go next: ${roundLabel(Math.ceil(heats.length / 2), 2)}`}><Path data={data} number={1} count={heats.length} /></FoldList>
      )}
      <Btn aria-expanded={advanced} className="mt-3 text-xs font-bold text-muted underline" onClick={() => setAdvanced(!advanced)}>{advanced ? "Hide advanced" : "Advanced: odds and risk"}</Btn>
      {advanced && <div className="mb-3">
        <label className="label" htmlFor="roundb">LIQUIDITY b FOR THE ROUND: {roundB}</label>
        <input
          id="roundb"
          type="range"
          min={2}
          max={40}
          step={1}
          value={roundB}
          onChange={(e) => {
            const b = Number(e.target.value);
            setRoundB(b);
            setHeats((hs) => hs.map((h) => ({ ...h, b })));
          }}
          className="w-full accent-[#FFD23D]"
        />
        <p className="text-sm text-muted">Worst case for this round: <b className="text-ink">{euro(Math.round(roundRisk))}</b> (budget {euro(data.risk.budgetCents)})</p>
      </div>}
      <div className="mt-4 flex flex-wrap gap-2">
        <Btn className="btn-staff-ghost" onClick={() => quiet(save().then(() => toast.ok("Saved")))}>Save</Btn>
        <Btn className="btn-staff-ghost" onClick={() => quiet(save().then(() => run("addDraftHeat", { roundId: draft.id })))}>Add {unit.toLowerCase()}</Btn>
        <Btn className="btn-staff-ghost" onClick={() => quiet(run(sd ? "suddenDeath" : "draftRound", sd ? { track: heats[0]?.track } : {}, later ? "Back to the set races" : "Redrawn"))}>{later ? "Undo my changes" : "Redraw"}</Btn>
        {sd && <Btn className="btn-staff-ghost" onClick={() => quiet(run("discardSuddenDeath", {}, "Draft deleted"))}>Delete draft</Btn>}
        <Btn
          className="btn-staff"
          onClick={() => quiet(save().then(() => run("publishRound", { roundId: draft.id }, sd ? "Published: betting is open" : draft.number === 1 ? "We're live: betting is open on every heat 🏁" : "Published: all heats are open")))}
        >
          Publish {sd ? "sudden death" : "round"}
        </Btn>
      </div>
    </Card>
  );
}

/** Swap who's in a heat that hasn't finished. */
export function EditRacers({ heatId, racerIds, data }: { heatId: string; racerIds: string[]; data: Admin }) {
  const [ids, setIds] = useState(racerIds);
  return (
    <div className="flex flex-col gap-2">
      {ids.map((id, i) => (
        <select key={i} aria-label={`Racer ${i + 1}`} className="input py-2" value={id} onChange={(e) => setIds(ids.map((x, j) => (j === i ? e.target.value : x)))}>
          {data.racerList.map((u) => <option key={u.id} value={u.id} disabled={ids.includes(u.id) && u.id !== id}>{u.name}</option>)}
        </select>
      ))}
      <p className="text-xs text-orange">Saving refunds every bet on this race in full, fee included.</p>
      <div className="grid grid-cols-2 gap-2">
        <Btn className="btn-staff-ghost" disabled={ids.join() === racerIds.join()} onClick={() => setIds(racerIds)}>Undo</Btn>
        <Btn className="btn-staff" disabled={ids.join() === racerIds.join()} onClick={() => quiet(run("editHeat", { heatId, racerIds: ids }, "Heat edited, bets refunded"))}>Save</Btn>
      </div>
    </div>
  );
}
