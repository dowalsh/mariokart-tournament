"use client";
import { useId, useState } from "react";
import { Btn, Loading } from "@/components/Btn";
import { Corrections } from "@/components/Corrections";
import { topSeedText } from "@/components/Seed";
import { Hotseat } from "@/components/Hotseat";
import { StaffTime } from "@/components/StaffTime";
import { Shell } from "@/components/Shell";
import { SuddenDeathRound } from "@/components/admin/SuddenDeath";
import { StaffBox, useAdminData } from "@/components/Staff";
import { toast } from "@/components/Toast";
import { AvatarLink, Avatar, Confirm, Empty, NameLink, Sheet } from "@/components/ui";
import { act, ApiError, useBoard, useMe } from "@/lib/client";
import type { PublicState } from "@/lib/state";
import { BRACKET, formatTime, parseTime, staffPlace } from "@/lib/timeTrial";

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
  const { through, suddenDeath, races, places } = t.cut;
  if (!races) return `${n} racing. ${BRACKET} go into the bracket, so everyone's through.`;
  return `${n} racing for ${BRACKET} places. The fastest ${through} go straight through. The other ${suddenDeath} race sudden death for the last ${places === 1 ? "place" : `${places} places`}${races > 1 ? `, in ${races} races` : ""}.`;
}

export default function TimeTrialPage() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const { data: admin } = useAdminData();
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
  const hot = t.open ? timed.filter((r) => t.hotseat.includes(r.racerId)) : [];
  const top = timed.filter((r) => r.top);
  const safe = timed.filter((r) => !hot.includes(r) && !r.top);
  const staff = board.event.trialStaffMs;
  const staffAt = staff === null ? -1 : staffPlace(timed.map((r) => r.ms!), staff);
  const row = (r: Trial["rows"][number], i: number) => {
    const [label, cls] = r.status ? STATUS[r.status] : ["", ""];
    return (
      <li key={r.racerId}>
        {i === staffAt && <StaffTime ms={staff!} />}
        <div className="flex items-center gap-2.5 border-b border-line py-2.5">
          <span className="w-6 shrink-0 text-center font-display italic text-muted">{i + 1}</span>
          <AvatarLink user={racer(r.racerId)} size={34} />
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <NameLink user={racer(r.racerId)} className="truncate text-[15px] font-bold" />
            {t.cut.races > 0 && !hot.includes(r) && !r.top && <span className={`w-fit rounded-md border-[1.5px] px-1.5 text-[9px] font-extrabold tracking-[0.06em] ${cls}`}>{label}</span>}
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
  };

  return (
    <Shell>
      <h1 className="sr-only">Time Trial</h1>
      <div className={`flex flex-col gap-3 px-4 pt-3 ${hot.length ? "pb-14" : ""}`}>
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

        {t.corrections.length > 0 && t.open && (marshal ? (
          <StaffBox role="MARSHAL" title="Time corrections"><Corrections board={board} canApprove /></StaffBox>
        ) : (
          <section className="rounded-2xl bg-card p-4">
            <h2 className="font-extrabold">Suggested corrections</h2>
            <p className="mb-3 text-sm text-muted">Waiting for a marshal or admin.</p>
            <Corrections board={board} canApprove={false} />
          </section>
        ))}

        {t.rows.length === 0 ? (
          <Empty>Nobody is down to race yet.</Empty>
        ) : (
          <>
            <p className="text-sm text-muted">
              {howItWorks(t)}
              {t.open && t.missing > 0 && <b className="text-ink"> {t.missing} still to set a time{t.cut.races > 0 && ", so this can change"}.</b>}
            </p>
            {admin && (admin.suddenDeath || (t.open && t.cut.races > 0)) && <StaffBox role="ADMIN" title="Sudden death" fold={admin.suddenDeath?.status !== "DRAFT"}><SuddenDeathRound data={admin} board={board} /></StaffBox>}
            {top.length > 0 && (
              <section aria-labelledby="topseeds" className="overflow-hidden rounded-2xl border-2 border-cyan bg-cyan/10">
                <div className="bg-cyan px-3 py-2 text-bg">
                  <h2 id="topseeds" className="font-display text-2xl italic leading-tight">TOP SEEDS</h2>
                  <p className="text-sm font-extrabold">{topSeedText(t)}</p>
                </div>
                <ol className="px-2 [&>li:last-child>div]:border-0">{top.map(row)}</ol>
              </section>
            )}
            {safe.length > 0 && <ol start={top.length + 1}>{safe.map((r, i) => row(r, top.length + i))}</ol>}
            {hot.length > 0 && <Hotseat board={board} me={user?.racerId}>{hot.map((r, i) => row(r, top.length + safe.length + i))}</Hotseat>}
            {staffAt === timed.length && <StaffTime ms={staff!} />}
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
        className={`${marshal ? "btn-staff" : "btn-gold"} mt-4 w-full`}
        disabled={parseTime(time) === null}
        onClick={async () => {
          if (await send("correctTime", { racerId, time }, (r) => (r.approved ? "Time corrected" : "Sent for approval"))) onClose();
        }}
      >
        {marshal ? "Correct it" : "Send correction"}
      </Btn>
      {marshal && <Btn className="btn-staff-ghost mt-2 w-full" onClick={() => setRemoving(true)}>Remove this time</Btn>}
    </Sheet>
  );
}
