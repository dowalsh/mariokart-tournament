"use client";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, type Admin } from "@/components/Staff";
import { StateBadge } from "@/components/ui";
import { euro } from "@/lib/format";
import * as L from "@/lib/lmsr";
import { inFinal } from "@/lib/phase";
import type { PublicState } from "@/lib/state";

export function NowRacing({ board }: { board: PublicState }) {
  const last = inFinal(board);
  return (
      <>
        <div className="grid grid-cols-2 gap-2">
          {(["WII1", "WII2"] as const).map((s) => {
            const h = board.heats.find((x) => x.wiiSlot === s);
            return (
              <div key={s} className="flex flex-col gap-1 rounded-xl bg-bg p-3">
                <div className="font-display text-gold">{board.event.wiiNames[s].toUpperCase()}</div>
                <div className="font-bold">{h ? h.label : "Idle"}</div>
                {h && <StateBadge state={h.state} lockedBy={h.lockedBy} />}
                {h?.state === "APPROVED" && (
                  <Btn className="btn-staff mt-1 h-9 text-sm" onClick={() => quiet(run("dismissWii", { slot: s }, last ? "Cleared" : "Next heat loaded"))}>
                    {last ? "Clear" : "Next heat"}
                  </Btn>
                )}
              </div>
            );
          })}
        </div>
        <Btn className="btn-staff-ghost mt-3 h-9 text-sm" onClick={() => quiet(run("swapWiis"))}>Swap {board.event.wiiNames.WII1} ⇄ {board.event.wiiNames.WII2}</Btn>
        <p className="mt-2 text-xs text-muted">
          {last
            ? "The approved result stays on its Wii until someone taps Clear."
            : "Approved results stay on their Wii until someone taps Next heat. Then the first heat in Up next loads automatically."}
        </p>
      </>
  );
}

/** The whole Up next queue, with buttons to reorder it or put a heat straight on a Wii. */
export function QueueEditor({ board }: { board: PublicState }) {
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  const queue = board.upNext.map((id) => board.heats.find((h) => h.id === id)!).filter(Boolean);
  return (
      <>
        {queue.length === 0 && <p className="text-sm text-muted">Empty. Publishing the next round fills it, and any idle Wii.</p>}
        {queue.map((h, i) => (
          <div key={h.id} className="mb-2 rounded-xl bg-bg p-3">
            <div className="mb-1 flex items-center justify-between">
              <span className="font-display text-gold">{i + 1}. {h.label.toUpperCase()}</span>
              <StateBadge state={h.state} lockedBy={h.lockedBy} />
            </div>
            <p className="mb-2 text-xs text-muted">{h.racers.map((r) => name(r.id)).join(", ")}</p>
            <div className="flex flex-wrap gap-1">
              <Btn aria-label="Move up" className="h-9 rounded-lg bg-panel px-3 text-xs font-extrabold" disabled={i === 0} onClick={() => quiet(run("moveInQueue", { heatId: h.id, dir: -1 }))}>↑</Btn>
              <Btn aria-label="Move down" className="h-9 rounded-lg bg-panel px-3 text-xs font-extrabold" disabled={i === queue.length - 1} onClick={() => quiet(run("moveInQueue", { heatId: h.id, dir: 1 }))}>↓</Btn>
              <Btn className="h-9 rounded-lg bg-panel px-2 text-xs font-extrabold text-muted" onClick={() => quiet(run("setWii", { heatId: h.id, slot: "WII1" }))}>Put on {board.event.wiiNames.WII1}</Btn>
              <Btn className="h-9 rounded-lg bg-panel px-2 text-xs font-extrabold text-muted" onClick={() => quiet(run("setWii", { heatId: h.id, slot: "WII2" }))}>Put on {board.event.wiiNames.WII2}</Btn>
            </div>
          </div>
        ))}
      </>
  );
}

export function CustomRace({ data, names, onDone }: { data: Admin; names: PublicState["event"]["wiiNames"]; onDone?: () => void }) {
  const [label, setLabel] = useState("Tie-breaker");
  const [ids, setIds] = useState<string[]>(["", ""]);
  const [chances, setChances] = useState<string[]>(["", ""]);
  const [noBets, setNoBets] = useState(false);
  const [b, setB] = useState(10);
  const [advanced, setAdvanced] = useState(false);
  const [newName, setNewName] = useState("");
  const [extra, setExtra] = useState<{ id: string; name: string }[]>([]);
  const list = [...data.racerList, ...extra.filter((x) => !data.racerList.some((r) => r.id === x.id))];
  const picked = ids.filter(Boolean);
  const filled = chances.slice(0, ids.length).filter((c) => c.trim() !== "");
  const total = filled.reduce((s, c) => s + (parseFloat(c) || 0), 0);
  const setAt = <T,>(xs: T[], i: number, v: T) => xs.map((x, j) => (j === i ? v : x));

  // Live house-risk advice (no restriction): worst case from the chances typed, or Kart IQ if blank.
  const ratingOf = (id: string) => data.racerList.find((r) => r.id === id)?.rating ?? L.DEFAULT_RATING;
  const allChances = filled.length === ids.length && filled.every((c) => parseFloat(c) > 0);
  const weights = picked.length === ids.length && picked.length >= 2
    ? (allChances ? chances.slice(0, ids.length).map((c) => parseFloat(c)) : filled.length === 0 ? ids.map(ratingOf) : null)
    : null;
  const worstCents = weights && b > 0 ? Math.round(L.worstCaseFromRatings(b, weights) * 100) : null;
  const r = data.risk;
  const riskNow = r.draftCents + r.unsettledCents + r.customCents + r.projectedLaterCents;

  async function create(place: "WII1" | "WII2" | "UP_NEXT") {
    const useChances = !noBets && filled.length > 0;
    await run(
      "customRace",
      {
        input: {
          label,
          racerIds: ids,
          chances: useChances ? chances.slice(0, ids.length).map((c) => (c.trim() ? parseFloat(c) : null)) : null,
          noBets,
          b,
          place,
        },
      },
      `${label} ${place === "UP_NEXT" ? "is first in Up next" : `is on ${names[place]}`}`,
    );
    setIds(["", ""]);
    setChances(["", ""]);
    onDone?.();
  }
  async function addNew() {
    const r = await run<{ id: string; name: string }>("addRacer", { name: newName }, `${newName.trim()} added to the racer list`);
    if (!r) return;
    setExtra((x) => [...x, r]);
    const i = ids.findIndex((x) => !x);
    if (i >= 0) setIds(setAt(ids, i, r.id));
    else if (ids.length < 4) {
      setIds([...ids, r.id]);
      setChances([...chances, ""]);
    }
    setNewName("");
  }

  return (
    <>
      <p className="mb-3 text-xs text-muted">
        Runs like a heat (Start race, result, approval) but sits outside the bracket. Use its result when you edit the next round&apos;s draw.
      </p>
      <label className="label" htmlFor="cr-label">LABEL</label>
      <input id="cr-label" className="input mb-3" value={label} onChange={(e) => setLabel(e.target.value)} />
      <div className="mb-1 grid grid-cols-[1fr_90px] gap-2 text-[10px] font-extrabold tracking-wider text-muted">
        <span>RACER</span>
        <span>{noBets ? "" : "WIN CHANCE %"}</span>
      </div>
      {ids.map((id, i) => (
        <div key={i} className="mb-2 grid grid-cols-[1fr_90px] gap-2">
          <select aria-label={`Racer ${i + 1}`} className="input py-2" value={id} onChange={(e) => setIds(setAt(ids, i, e.target.value))}>
            <option value="">Pick a racer</option>
            {list.map((r) => (
              <option key={r.id} value={r.id} disabled={ids.includes(r.id) && r.id !== id}>{r.name}</option>
            ))}
          </select>
          {!noBets && (
            <input
              aria-label={`Win chance for racer ${i + 1}`}
              className="input py-2"
              inputMode="decimal"
              placeholder="Kart IQ"
              value={chances[i] ?? ""}
              onChange={(e) => setChances(setAt(chances, i, e.target.value))}
            />
          )}
        </div>
      ))}
      <div className="mb-3 flex flex-wrap gap-2">
        {ids.length < 4 && (
          <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => { setIds([...ids, ""]); setChances([...chances, ""]); }}>+ Racer</Btn>
        )}
        {ids.length > 2 && (
          <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => { setIds(ids.slice(0, -1)); setChances(chances.slice(0, ids.length - 1)); }}>− Racer</Btn>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="New racer name" className="input h-9 flex-1 py-1 text-sm" placeholder="Someone new? Type their name" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <Btn className="btn-staff-ghost h-9 text-sm" disabled={!newName.trim()} onClick={() => quiet(addNew())}>Add to race</Btn>
      </div>
      {!noBets && (
        <p className="mb-2 text-xs text-muted">
          {filled.length === 0
            ? "Leave chances blank to price from Kart IQ."
            : filled.length < ids.length
              ? "Give every racer a chance, or leave them all blank."
              : `Chances add up to ${total}%${Math.abs(total - 100) > 0.5 ? ", so they'll be scaled to 100%" : ""}.`}
        </p>
      )}
      {advanced && !noBets && worstCents != null && (
        <div className="mb-3 rounded-lg bg-card p-2 text-xs">
          <div className="flex justify-between">
            <span className="text-muted">Max house loss on this race</span>
            <b className="text-ink">{euro(worstCents)}</b>
          </div>
          <div className="flex justify-between">
            <span className="text-muted">Risk meter after adding it</span>
            <b className={riskNow + worstCents > r.budgetCents ? "text-pink" : "text-ink"}>{euro(riskNow + worstCents)} / {euro(r.budgetCents)}</b>
          </div>
        </div>
      )}
      <div className="mb-3 flex items-center gap-4">
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={noBets} onChange={(e) => setNoBets(e.target.checked)} /> No bets
        </label>
        {!noBets && !advanced && <Btn className="text-xs font-bold text-muted underline" onClick={() => setAdvanced(true)}>Advanced: odds and risk</Btn>}
        {advanced && !noBets && (
          <label className="flex items-center gap-1 text-xs text-muted">
            b
            <input className="input h-8 !w-16 py-0 text-sm" type="number" value={b} onChange={(e) => setB(Number(e.target.value))} />
          </label>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(["WII1", "WII2", "UP_NEXT"] as const).map((p) => (
          <Btn
            key={p}
            className={p === "UP_NEXT" ? "btn-staff-ghost h-10 text-sm" : "btn-staff h-10 text-sm"}
            disabled={picked.length !== ids.length || picked.length < 2}
            onClick={() => quiet(create(p))}
          >
            {p === "UP_NEXT" ? "Top of Up next" : `On ${names[p]} now`}
          </Btn>
        ))}
      </div>
    </>
  );
}
