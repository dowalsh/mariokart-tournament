"use client";
import { useId, useState } from "react";
import { Btn, Loading } from "@/components/Btn";
import { Shell } from "@/components/Shell";
import { toast } from "@/components/Toast";
import { AvatarLink, Avatar, Confirm, Empty, NameLink, Sheet } from "@/components/ui";
import { act, ApiError, useBoard, useMe } from "@/lib/client";
import type { PublicState } from "@/lib/state";
import { BRACKET, formatTime, parseTime } from "@/lib/timeTrial";

type Trial = PublicState["timeTrial"];
const STATUS = {
  THROUGH: ["THROUGH", "border-go text-go"],
  SUDDEN_DEATH: ["SUDDEN DEATH", "border-orange text-orange"],
  OUT: ["OUT", "border-line2 text-muted"],
} as const;

/** Runs a write and shows how it went. True if it worked. */
async function send(type: string, payload: Record<string, unknown>, ok: string | ((r: any) => string)) {
  try {
    const r = await act<any>(type, payload);
    toast.ok(typeof ok === "string" ? ok : ok(r));
    return true;
  } catch (e) {
    toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    return false;
  }
}

function TimeInput({ value, onChange }: { value: string; onChange: (s: string) => void }) {
  const id = useId();
  const ms = parseTime(value);
  return (
    <>
      <label className="label" htmlFor={id}>TIME</label>
      <input id={id} className="input mt-1 font-display text-2xl tabular-nums" inputMode="decimal" autoComplete="off" placeholder="1:20.859" value={value} onChange={(e) => onChange(e.target.value)} />
      <p className={`mt-1.5 text-sm ${value && ms === null ? "text-pink" : "text-muted"}`} aria-live="polite">
        {!value ? "Just the digits is fine, like 120859. Missing digits save as 9s." : ms === null ? "That doesn't look like a time." : <>Saves as <b className="text-ink">{formatTime(ms)}</b></>}
      </p>
    </>
  );
}

function howItWorks(t: Trial) {
  const n = t.rows.length;
  const { through, suddenDeath, races } = t.cut;
  if (!races) return `${n} racing. ${BRACKET} go into the bracket, so everyone's through.`;
  return `${n} racing for ${BRACKET} places. The fastest ${through} go straight through. The other ${suddenDeath} race sudden death for the last ${races === 1 ? "place" : `${races} places`}.`;
}

export default function TimeTrialPage() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const [picked, setPicked] = useState<string | null>(null); // null = not touched, so start on yourself
  const [time, setTime] = useState("");
  const [fixing, setFixing] = useState<string | null>(null);
  if (!board) return <Shell><Loading /></Shell>;
  const t = board.timeTrial;
  const user = me?.me?.user;
  const approved = user?.status === "APPROVED";
  const marshal = approved && (user.role === "MARSHAL" || user.role === "ADMIN");
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const waiting = t.rows.filter((r) => r.ms === null);
  const timed = t.rows.filter((r) => r.ms !== null);
  const chosen = picked ?? user?.racerId ?? "";
  const racerId = waiting.some((r) => r.racerId === chosen) ? chosen : "";
  const fix = t.rows.find((r) => r.racerId === fixing);

  return (
    <Shell>
      <h1 className="sr-only">Time Trial</h1>
      <div className="flex flex-col gap-3 px-4 pt-3">
        {board.event.trialTrack && (
          <div>
            <div className="label">TIME TRIAL TRACK</div>
            <div className="hud-title text-3xl leading-tight">{board.event.trialTrack}</div>
          </div>
        )}
        {t.open && approved && waiting.length > 0 && (
          <section className="rounded-2xl bg-card p-4">
            <h2 className="mb-3 font-extrabold">Log a time</h2>
            <label className="label" htmlFor="racer">RACER</label>
            <select id="racer" className="input mb-3 mt-1" value={racerId} onChange={(e) => setPicked(e.target.value)}>
              <option value="">Pick a racer</option>
              {waiting.map((r) => <option key={r.racerId} value={r.racerId}>{racer(r.racerId)?.name}{r.racerId === user.racerId ? " (you)" : ""}</option>)}
            </select>
            <TimeInput value={time} onChange={setTime} />
            <Btn
              className="btn-gold mt-3 w-full"
              disabled={!racerId || parseTime(time) === null}
              onClick={async () => {
                if (await send("submitTime", { racerId, time }, (r) => `${racer(racerId)?.name}: ${formatTime(r.ms)}`)) { setTime(""); setPicked(""); }
              }}
            >
              Save time
            </Btn>
            <p className="mt-2 text-center text-xs text-muted">One go each. You can log a time for anyone.</p>
          </section>
        )}
        {!t.open && (
          <p className="rounded-xl bg-card p-3 text-center text-sm font-bold text-muted">
            {board.event.status === "PRE_EVENT" ? "Time trials haven't started yet. Get practising!" : "Time trials are over."}
          </p>
        )}

        {t.corrections.length > 0 && t.open && (
          <section className="rounded-2xl border-2 border-gold bg-card p-4">
            <h2 className="mb-1 font-extrabold text-gold">Corrections to approve</h2>
            {!marshal && <p className="text-sm text-muted">Waiting for a marshal or admin.</p>}
            {t.corrections.map((c) => {
              const now = t.rows.find((r) => r.racerId === c.racerId)?.ms;
              return (
                <div key={c.id} className="mt-3 border-t border-line pt-3">
                  <p className="font-bold">{racer(c.racerId)?.name}: <span className="tabular-nums text-muted line-through">{now != null && formatTime(now)}</span> <span className="tabular-nums text-gold">{formatTime(c.ms)}</span></p>
                  <p className="text-xs text-muted">Suggested by {c.by}</p>
                  {marshal && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <Btn className="btn-ghost" onClick={() => send("handleCorrection", { id: c.id, approve: false }, "Correction rejected")}>Reject</Btn>
                      <Btn className="btn-go" onClick={() => send("handleCorrection", { id: c.id, approve: true }, "Correction approved")}>Approve</Btn>
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        )}

        {t.rows.length === 0 ? (
          <Empty>Nobody is down to race yet.</Empty>
        ) : (
          <>
            <p className="text-sm text-muted">
              {howItWorks(t)}
              {t.open && t.missing > 0 && <b className="text-ink"> {t.missing} still to set a time{t.cut.races > 0 && ", so this can change"}.</b>}
            </p>
            {user?.role === "ADMIN" && approved && t.open && t.cut.races > 0 && <SuddenDeath t={t} />}
            <ol>
              {timed.map((r, i) => {
                const [label, cls] = r.status ? STATUS[r.status] : ["", ""];
                return (
                  <li key={r.racerId}>
                    {i === t.cut.through && t.cut.races > 0 && !t.races && (
                      <div className="flex items-center gap-2 py-1 text-[11px] font-extrabold tracking-[0.1em] text-orange">
                        <span className="flex-1 border-t-2 border-dashed border-orange" />SUDDEN DEATH<span className="flex-1 border-t-2 border-dashed border-orange" />
                      </div>
                    )}
                    <div className="flex items-center gap-2.5 border-b border-line py-2.5">
                      <span className="w-6 shrink-0 text-center font-display italic text-muted">{i + 1}</span>
                      <AvatarLink user={racer(r.racerId)} size={34} />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <NameLink user={racer(r.racerId)} className="truncate text-[15px] font-bold" />
                        {t.cut.races > 0 && <span className={`w-fit rounded-md border-[1.5px] px-1.5 text-[9px] font-extrabold tracking-[0.06em] ${cls}`}>{label}</span>}
                      </span>
                      {t.open && approved ? (
                        <button type="button" onClick={() => setFixing(r.racerId)} aria-label={`Correct ${racer(r.racerId)?.name}'s time, ${formatTime(r.ms!)}`} className="flex h-10 flex-col items-end justify-center">
                          <span className="text-lg font-bold leading-tight tabular-nums text-cyan">{formatTime(r.ms!)}</span>
                          <span className="text-[11px] text-muted underline">Correct it</span>
                        </button>
                      ) : (
                        <span className="text-lg font-bold tabular-nums text-cyan">{formatTime(r.ms!)}</span>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
            {waiting.length > 0 && (
              <section className="mt-2">
                <h2 className="label">NO TIME YET ({waiting.length})</h2>
                <ul>
                  {waiting.map((r) => (
                    <li key={r.racerId} className="flex items-center gap-2.5 border-b border-line py-2 text-muted">
                      <Avatar user={racer(r.racerId)} size={28} />
                      <span className="min-w-0 flex-1 truncate font-bold">{racer(r.racerId)?.name}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
      {fix && fix.ms !== null && (
        <FixSheet key={fix.racerId} racerId={fix.racerId} name={racer(fix.racerId)?.name ?? "?"} ms={fix.ms} by={fix.by} marshal={!!marshal} onClose={() => setFixing(null)} />
      )}
    </Shell>
  );
}

function FixSheet({ racerId, name, ms, by, marshal, onClose }: { racerId: string; name: string; ms: number; by: string | null; marshal: boolean; onClose: () => void }) {
  const [time, setTime] = useState("");
  const [removing, setRemoving] = useState(false);
  if (removing)
    return (
      <Confirm
        open title="Remove this time?" confirmLabel="Remove" onClose={() => setRemoving(false)}
        body={<>{name}&apos;s {formatTime(ms)} goes, and they can set a new one. Use this if it was logged for the wrong racer.</>}
        onConfirm={async () => { if (await send("removeTime", { racerId }, `${name}'s time removed`)) onClose(); }}
      />
    );
  return (
    <Sheet open onClose={onClose} title={`Correct ${name}'s time`}>
      <p className="mb-4 text-muted">It&apos;s <b className="tabular-nums text-ink">{formatTime(ms)}</b> now, logged by {by}.</p>
      <TimeInput value={time} onChange={setTime} />
      {!marshal && <p className="mt-3 text-sm text-muted">A marshal or admin has to approve it before it changes.</p>}
      <Btn
        className="btn-gold mt-4 w-full"
        disabled={parseTime(time) === null}
        onClick={async () => {
          if (await send("correctTime", { racerId, time }, (r) => (r.approved ? "Time corrected" : "Sent for approval"))) onClose();
        }}
      >
        {marshal ? "Correct it" : "Send correction"}
      </Btn>
      {marshal && <Btn className="btn-ghost mt-2 w-full" onClick={() => setRemoving(true)}>Remove this time</Btn>}
    </Sheet>
  );
}

/** Admin: draws the sudden death races, and says what's holding them up. */
function SuddenDeath({ t }: { t: Trial }) {
  const { races, suddenDeath } = t.cut;
  const drawn = t.races > 0;
  return (
    <section className="rounded-2xl border-2 border-orange bg-card p-4">
      <h2 className="font-extrabold text-orange">Sudden death (admin)</h2>
      <p className="mt-1 text-sm text-muted">
        {t.missing > 0
          ? `Waiting on ${t.missing} more ${t.missing === 1 ? "time" : "times"}. If someone isn't racing, untick them in Admin, Racers.`
          : drawn
            ? `Drawn. ${races === 1 ? "The winner goes" : "Each winner goes"} through once the result is approved. Then draft Round 1 in Admin.`
            : `${suddenDeath} racers drawn at random into ${races === 1 ? "1 race" : `${races} races`}, with 1 winner from each. No betting. They go first in Up next.`}
      </p>
      {drawn && t.stale && <p className="mt-2 text-sm font-bold text-pink">The times or racers have changed since this was drawn{t.canRedraw ? ". Redraw it." : ", but it's already under way."}</p>}
      {t.missing === 0 && (!drawn || t.canRedraw) && (
          <Btn className={`${drawn ? "btn-ghost" : "btn-gold"} mt-3 w-full`} onClick={() => send("suddenDeath", {}, "Sudden death drawn")}>
            {drawn ? "Redraw sudden death" : "Draw sudden death"}
          </Btn>
      )}
    </section>
  );
}
