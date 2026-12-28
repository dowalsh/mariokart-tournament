"use client";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, type Admin } from "@/components/Staff";
import { Confirm, StateBadge } from "@/components/ui";
import { toast } from "@/components/Toast";
import { euro, ordinal } from "@/lib/format";
import * as L from "@/lib/lmsr";
import { NEW_KART_IQ, ratingFromKartIq } from "@/lib/kartIq";
import type { PublicState } from "@/lib/state";
import { isWii, WIIS, type Wii } from "@/lib/wii";
import { OddsStepper } from "./OddsRating";
import { WiiPicker } from "./Wiis";

export function NowRacing({ board }: { board: PublicState }) {
  const { wiiNames, wiis } = board.event;
  const on = (s: Wii) => board.heats.find((h) => h.wiiSlot === s);
  const published = board.heats.some((h) => !h.custom || h.suddenDeath);
  return (
    <>
      <div className="grid gap-2">
        {/* Wiis with nothing on them still show here: you can put a race on any of them. */}
        {WIIS.map((s) => {
          const h = on(s);
          const loads = board.heats.some((x) => x.forWii === s && !isWii(x.wiiSlot)) || (wiis.includes(s) && board.upNext.length > 0);
          const small = "h-9 rounded-lg bg-panel px-2.5 text-xs font-extrabold text-muted";
          return (
            <div key={s} className="flex flex-col gap-2 rounded-xl bg-bg p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="min-w-0 truncate"><span className="font-display text-gold">{wiiNames[s].toUpperCase()}</span> <b className={h ? "" : "text-dim"}>{h ? h.label : wiis.includes(s) ? "Idle" : "Off"}</b></span>
                {h && <StateBadge state={h.state} lockedBy={h.lockedBy} noBets={h.noBets} />}
              </div>
              {h && (
                <div className="flex flex-wrap gap-1">
                  {h.state === "APPROVED" && <Btn className="btn-staff !h-9 !rounded-lg !px-3 text-xs" onClick={() => quiet(run("dismissWii", { slot: s }, loads ? "Next race loaded" : "Cleared"))}>{loads ? "Next race" : "Clear"}</Btn>}
                  {WIIS.filter((x) => x !== s).map((x) => (
                    <Btn key={x} className={small} onClick={() => quiet(run("setWii", { heatId: h.id, slot: x }, `${h.label} is on ${wiiNames[x]}`))}>{on(x) ? "Swap with" : "Move to"} {wiiNames[x]}</Btn>
                  ))}
                  {h.state === "OPEN" && <Btn className={small} onClick={() => quiet(run("setWii", { heatId: h.id, slot: "UP_NEXT" }, `${h.label} is back in Up next`))}>Take off</Btn>}
                  {h.custom && !h.suddenDeath && h.state !== "APPROVED" && <CallOff heat={h} small />}
                </div>
              )}
            </div>
          );
        })}
      </div>
      {published && (
        <div className="mt-4">
          <WiiPicker label="WIIS FOR THIS ROUND" names={wiiNames} value={wiis} onChange={(next) => quiet(run("roundWiis", { wiis: next }, "Wiis changed"))} />
          <p className="mt-2 text-xs text-muted">Ticked Wiis load the next heat after each result is cleared. Untick one and its heat goes back to Up next, unless it has started. A result on any other Wii clears itself after 2 minutes.</p>
        </div>
      )}
    </>
  );
}

/** For a custom race that isn't happening. */
export function CallOff({ heat, small }: { heat: PublicState["heats"][number]; small?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Btn className={small ? "h-9 rounded-lg bg-panel px-2.5 text-xs font-extrabold text-pink" : "btn-staff-ghost w-full"} onClick={() => setOpen(true)}>Call it off</Btn>
      <Confirm
        open={open}
        title={`Call off ${heat.label}?`}
        body={heat.betCount === 0 ? "No bets on it. It comes off the board." : <><b className="text-orange">{heat.betCount === 1 ? "1 bet is" : `${heat.betCount} bets are`} refunded in full</b>, and it comes off the board.</>}
        confirmLabel="Call it off"
        cancelLabel="Keep it"
        onClose={() => setOpen(false)}
        onConfirm={() => quiet(run("callOffRace", { heatId: heat.id }, `${heat.label} called off`).then(() => setOpen(false)))}
      />
    </>
  );
}

/** The whole Up next queue, with buttons to reorder it or put a heat straight on a Wii. */
export function QueueEditor({ board }: { board: PublicState }) {
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  const queue = board.upNext.map((id) => board.heats.find((h) => h.id === id)!).filter(Boolean);
  const waiting = board.heats.filter((h) => h.forWii && !isWii(h.wiiSlot) && h.state !== "APPROVED").sort((a, b) => a.wiiOrder - b.wiiOrder);
  const putOn = (heatId: string) => WIIS.map((s) => (
    <Btn key={s} className="h-9 rounded-lg bg-panel px-2 text-xs font-extrabold text-muted" onClick={() => quiet(run("setWii", { heatId, slot: s }))}>On {board.event.wiiNames[s]}</Btn>
  ));
  return (
      <>
        {waiting.map((h) => (
          <div key={h.id} className="mb-2 rounded-xl bg-bg p-3">
            <div className="mb-1 flex items-center justify-between gap-2">
              <span className="min-w-0 truncate font-display text-gold">{h.label.toUpperCase()}</span>
              <span className="shrink-0 text-xs font-bold text-cyan">Next on {board.event.wiiNames[h.forWii!]}</span>
            </div>
            <p className="mb-2 text-xs text-muted">{h.racers.map((r) => name(r.id)).join(", ")}</p>
            <div className="flex flex-wrap gap-1">{putOn(h.id)}<CallOff heat={h} small /></div>
          </div>
        ))}
        {queue.length === 0 && waiting.length === 0 && <p className="text-sm text-muted">Empty. Publishing the next round fills it, and any idle Wii.</p>}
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
              {putOn(h.id)}
              {h.custom && !h.suddenDeath && <CallOff heat={h} small />}
            </div>
          </div>
        ))}
      </>
  );
}

type NewRacer = { id: string; name: string; oddsRating: number };

export function CustomRace({ data, board, onDone }: { data: Admin; board: PublicState; onDone?: () => void }) {
  const names = board.event.wiiNames;
  const [label, setLabel] = useState("Tie-breaker");
  const [ids, setIds] = useState<string[]>(["", ""]);
  const [chances, setChances] = useState<string[]>(["", ""]);
  const [noBets, setNoBets] = useState(false);
  const [b, setB] = useState(10);
  const [newName, setNewName] = useState("");
  // One-off racers, added to the list only when the race is created.
  const [added, setAdded] = useState<NewRacer[]>([]);
  const isNew = (id: string) => added.find((r) => r.id === id);
  const picked = ids.filter(Boolean);
  const ready = picked.length === ids.length && picked.length >= 2;
  const filled = chances.slice(0, ids.length).filter((c) => c.trim() !== "");
  const total = filled.reduce((s, c) => s + (parseFloat(c) || 0), 0);
  const setAt = <T,>(xs: T[], i: number, v: T) => xs.map((x, j) => (j === i ? v : x));

  // Live odds and house risk: from the chances typed, or the odds ratings if they're blank.
  const listed = (id: string) => data.racerList.find((r) => r.id === id);
  const weightOf = (id: string) => (isNew(id) ? ratingFromKartIq(isNew(id)!.oddsRating) : listed(id)?.rating ?? L.DEFAULT_RATING);
  const allChances = filled.length === ids.length && filled.every((c) => parseFloat(c) > 0);
  const bOk = b >= 1 && b <= 200;
  const weights = !ready || !bOk ? null : allChances ? chances.slice(0, ids.length).map((c) => parseFloat(c)) : filled.length === 0 ? ids.map(weightOf) : null;
  const q = weights && L.openingQ(weights, b);
  const winPct = (i: number) => (q ? Math.round(L.bundlePrice(q, b, L.bundle(ids.length, i, "WIN")) * 100) : null);
  const worstCents = weights ? Math.round(L.worstCaseFromRatings(b, weights) * 100) : null;
  const r = data.risk;
  const riskNow = r.draftCents + r.unsettledCents + r.customCents + r.projectedLaterCents;

  // Anyone due in another race: a warning, never a block.
  const clashes = picked.flatMap((id) =>
    board.heats
      .filter((h) => h.state !== "APPROVED" && h.racers.some((x) => x.id === id))
      .map((h) => {
        const at = board.upNext.indexOf(h.id);
        return `${listed(id)?.name} is also in ${h.label}, ${isWii(h.wiiSlot) ? `on ${names[h.wiiSlot]}` : at >= 0 ? `${ordinal(at + 1)} in Up next` : "waiting"}.`;
      }),
  );
  const onWii = (s: Wii) => board.heats.find((h) => h.wiiSlot === s);
  const busy = (s: Wii) => ["LOCKED", "TENTATIVE"].includes(onWii(s)?.state ?? "");

  async function create(place: Wii | "UP_NEXT") {
    const newRacers = added.filter((x) => ids.includes(x.id));
    const { waits } = await run<{ waits: boolean }>("customRace", {
      input: {
        label,
        racerIds: ids.map((id) => (isNew(id) ? `new:${newRacers.findIndex((x) => x.id === id)}` : id)),
        newRacers: newRacers.map(({ name, oddsRating }) => ({ name, oddsRating })),
        chances: !noBets && filled.length > 0 ? chances.slice(0, ids.length).map((c) => (c.trim() ? parseFloat(c) : null)) : null,
        noBets,
        b,
        place,
      },
    });
    toast.ok(`${label} ${place === "UP_NEXT" ? "is first in Up next" : waits ? `is next on ${names[place]}` : `is on ${names[place]}`}`);
    setIds(["", ""]);
    setChances(["", ""]);
    setAdded([]);
    onDone?.();
  }
  function addNew() {
    const name = newName.trim();
    const known = [...data.racerList.map((x) => ({ id: x.id, name: x.realName })), ...added].find((x) => x.name.toLowerCase() === name.toLowerCase());
    if (known && ids.includes(known.id)) return void toast.err(`${name} is already in this race.`);
    const racer = known ?? { id: `one-off-${Date.now()}`, name, oddsRating: NEW_KART_IQ };
    const i = ids.findIndex((x) => !x);
    if (i < 0 && ids.length >= 4) return void toast.err("A race has up to 4 racers.");
    if (!known) setAdded([...added, racer as NewRacer]);
    if (i >= 0) setIds(setAt(ids, i, racer.id));
    else {
      setIds([...ids, racer.id]);
      setChances([...chances, ""]);
    }
    setNewName("");
  }
  const place = (s: Wii) => (busy(s) ? `Next on ${names[s]}` : `On ${names[s]} now`);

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
      {ids.map((id, i) => {
        const fresh = isNew(id);
        const old = listed(id);
        return (
          <div key={i} className="mb-2 rounded-xl bg-card p-2">
            <div className={`grid gap-2 ${noBets ? "" : "grid-cols-[1fr_90px]"}`}>
              <select aria-label={`Racer ${i + 1}`} className="input min-w-0 py-2" value={id} onChange={(e) => setIds(setAt(ids, i, e.target.value))}>
                <option value="">Pick a racer</option>
                {added.map((x) => <option key={x.id} value={x.id} disabled={ids.includes(x.id) && x.id !== id}>{x.name} (one-off)</option>)}
                {data.racerList.map((x) => (
                  <option key={x.id} value={x.id} disabled={ids.includes(x.id) && x.id !== id}>{x.name}</option>
                ))}
              </select>
              {!noBets && (
                <input
                  aria-label={`Win chance for racer ${i + 1}`}
                  className="input py-2"
                  inputMode="decimal"
                  placeholder={winPct(i) === null ? "Auto" : String(winPct(i))}
                  value={chances[i] ?? ""}
                  onChange={(e) => setChances(setAt(chances, i, e.target.value))}
                />
              )}
            </div>
            {!noBets && fresh ? (
              <div className="mt-2 flex items-center justify-between gap-2 pl-1">
                <span className="text-xs font-bold text-muted">New racer · odds rating</span>
                <OddsStepper name={fresh.name} value={fresh.oddsRating} onChange={(oddsRating) => setAdded(added.map((x) => (x.id === id ? { ...x, oddsRating } : x)))} />
              </div>
            ) : !noBets && old ? (
              <p className="mt-1 pl-1 text-xs text-muted">{old.raced ? "Kart IQ" : "New racer · odds rating"} {Math.round(old.kartIq)}</p>
            ) : null}
          </div>
        );
      })}
      <div className="mb-3 flex flex-wrap gap-2">
        {ids.length < 4 && (
          <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => { setIds([...ids, ""]); setChances([...chances, ""]); }}>+ Racer</Btn>
        )}
        {ids.length > 2 && (
          <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => { setIds(ids.slice(0, -1)); setChances(chances.slice(0, ids.length - 1)); }}>− Racer</Btn>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="New racer name" className="input h-9 flex-1 py-1 text-sm" placeholder="Someone new? Type their name" maxLength={40} value={newName} onChange={(e) => setNewName(e.target.value)} />
        <Btn className="btn-staff-ghost h-9 text-sm" disabled={!newName.trim()} onClick={addNew}>Add to race</Btn>
      </div>
      <label className="mb-3 flex items-center gap-2 text-sm">
        <input type="checkbox" checked={noBets} onChange={(e) => setNoBets(e.target.checked)} /> No bets
      </label>
      {!noBets && (
        <>
          <p className="mb-2 text-xs text-muted">
            {filled.length === 0
              ? "Leave chances blank to use the odds ratings."
              : filled.length < ids.length
                ? "Give every racer a chance, or leave them all blank."
                : `Chances add up to ${total}%${Math.abs(total - 100) > 0.5 ? ", so they'll be scaled to 100%" : ""}.`}
          </p>
          <div className="mb-3 rounded-xl bg-card p-3 text-sm">
            <div className="mb-2 flex items-center gap-3">
              <label className="label shrink-0" htmlFor="cr-b">LIQUIDITY b</label>
              <input id="cr-b" type="range" min={2} max={40} step={1} value={b || 2} onChange={(e) => setB(Number(e.target.value))} className="min-w-0 flex-1 accent-[#A98BFF]" />
              <input aria-label="Liquidity b, exact" className="input h-9 !w-16 py-0 text-sm" type="number" min={1} max={200} value={b || ""} onChange={(e) => setB(Number(e.target.value))} />
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Max house loss on this race</span>
              <b>{worstCents === null ? "Pick the racers" : euro(worstCents, { total: true })}</b>
            </div>
            <div className="flex justify-between gap-3">
              <span className="text-muted">Risk meter with it added</span>
              <b className={worstCents !== null && riskNow + worstCents > r.budgetCents ? "text-pink" : ""}>{euro(riskNow + (worstCents ?? 0), { total: true })} / {euro(r.budgetCents, { total: true })}</b>
            </div>
          </div>
        </>
      )}
      {clashes.length > 0 && <div className="mb-3 text-sm font-bold text-orange">{clashes.map((c) => <p key={c}>{c}</p>)}</div>}
      <Btn className="btn-staff w-full" disabled={!ready || !bOk} onClick={() => quiet(create("WII3"))}>{place("WII3")}</Btn>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {(["WII1", "WII2", "UP_NEXT"] as const).map((p) => (
          <Btn key={p} className="btn-staff-ghost h-11 !px-1 text-xs leading-tight" disabled={!ready || !bOk} onClick={() => quiet(create(p))}>
            {p === "UP_NEXT" ? "Up next" : busy(p) ? place(p) : names[p]}
          </Btn>
        ))}
      </div>
    </>
  );
}
