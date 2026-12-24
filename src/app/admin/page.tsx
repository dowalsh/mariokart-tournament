"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { Btn, Loading } from "@/components/Btn";
import { toast } from "@/components/Toast";
import { Avatar, Confirm, Empty, Sheet, StateBadge } from "@/components/ui";
import { act, ApiError, useBoard, useMe } from "@/lib/client";
import { euro, LINE_LABEL, timeIE } from "@/lib/format";
import { beforeNight, PHASE, TRACK_MAX } from "@/lib/phase";
import { similarRacers } from "@/lib/names";
import type { getAdminState, PublicState } from "@/lib/state";
import * as L from "@/lib/lmsr";
import { WII_NAME_MAX } from "@/lib/wii";

type Admin = Awaited<ReturnType<typeof getAdminState>>;
const TABS = ["Queue", "Rounds", "Wiis", "Results", "Money", "People", "Racers", "Timeline", "Settings", "Night"] as const;
type Tab = (typeof TABS)[number];

async function run<T = unknown>(type: string, payload: Record<string, unknown> = {}, ok?: string): Promise<T> {
  try {
    const r = await act<T>(type, payload);
    if (ok) toast.ok(ok);
    return r;
  } catch (e) {
    toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    throw e;
  }
}
const quiet = (p: Promise<unknown>) => p.catch(() => {});
const toCents = (s: string) => Math.round(parseFloat(s.replace(",", ".")) * 100);
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function AdminPage() {
  const { data: me } = useMe();
  const { data, error } = useSWR<Admin>(me?.me?.user.role === "ADMIN" ? "/api/admin" : null, { refreshInterval: 2500 });
  const { data: board } = useBoard();
  const [tab, setTab] = useState<Tab>("Queue");
  if (me && me.me?.user.role !== "ADMIN")
    return <p className="p-6 text-muted">Admins only. <Link className="text-cyan underline" href="/">Back</Link></p>;
  if (error) return <p className="p-6 text-pink">Couldn&apos;t load the admin panel.</p>;
  if (!data || !board) return <Loading />;
  const badge: Partial<Record<Tab, number>> = {
    Queue: data.queue.length + data.topUps.length,
    Results: board.heats.filter((h) => h.state === "TENTATIVE").length,
    Money: data.users.filter((u) => u.balanceCents < 0).length,
  };
  return (
    <div className="mx-auto max-w-3xl pb-20">
      <div className="checker h-[14px]" />
      <header className="flex items-center justify-between bg-panel px-4 py-3">
        <Link href="/" className="text-sm font-bold text-muted">← App</Link>
        <h1 className="hud-title text-2xl">ADMIN</h1>
        {beforeNight(data.event.status) && (
          <Btn className="rounded-lg bg-cyan px-2 py-1 text-[11px] font-extrabold text-bg" onClick={() => setTab("Night")}>{PHASE[data.event.status].toUpperCase()}</Btn>
        )}
        <span className="font-display text-pink">{euro(board.event.charityCents)}</span>
      </header>
      {!data.invariants.balanced && (
        <p className="bg-pink p-2 text-center text-sm font-bold text-bg">Ledger check failed: money in ≠ balances + charity + paid out + held. Investigate.</p>
      )}
      <nav className="flex gap-1 overflow-x-auto p-2">
        {TABS.map((t) => (
          <Btn
            key={t}
            onClick={() => setTab(t)}
            className={`shrink-0 rounded-lg px-3 py-2 text-sm font-extrabold ${tab === t ? "bg-gold text-bg" : "bg-card text-muted"}`}
          >
            {t}
            {badge[t] ? <span className="ml-1 rounded bg-pink px-1.5 text-bg">{badge[t]}</span> : null}
          </Btn>
        ))}
      </nav>
      <div className="p-3">
        {tab === "Queue" && <QueueTab data={data} />}
        {tab === "Rounds" && <RoundsTab data={data} />}
        {tab === "Wiis" && <WiisTab data={data} board={board} />}
        {tab === "Results" && <ResultsTab board={board} />}
        {tab === "Money" && <MoneyTab data={data} />}
        {tab === "People" && <PeopleTab data={data} />}
        {tab === "Racers" && <ListTab data={data} />}
        {tab === "Timeline" && <TimelineTab data={data} board={board} />}
        {tab === "Settings" && <SettingsTab data={data} />}
        {tab === "Night" && <NightTab data={data} charityCents={board.event.charityCents} />}
      </div>
    </div>
  );
}

function Card({ title, children }: { title?: string; children: React.ReactNode }) {
  return (
    <section className="mb-3 rounded-2xl bg-card p-4">
      {title && <h2 className="label mb-3">{title.toUpperCase()}</h2>}
      {children}
    </section>
  );
}

// ---------- Queue ----------
const askedAsNew = (q: Admin["queue"][number]) => q.isRacer && !q.claimedRacerId;
const NewRacerTag = () => <span className="rounded bg-orange px-1.5 py-0.5 text-[11px] font-extrabold text-bg">NEW RACER</span>;

function QueueTab({ data }: { data: Admin }) {
  const [ask, setAsk] = useState<Admin["queue"][number] | null>(null);
  const [link, setLink] = useState<string>(""); // racer id, "new", "" (not racing), or "?" (not chosen yet)
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  // Someone joining as a new racer may be on the list already under another spelling.
  const lookalikes = (q: Admin["queue"][number]) =>
    askedAsNew(q) ? similarRacers(q.name, data.racerList.filter((r) => !r.linkedTo)) : [];
  const alike = ask ? lookalikes(ask) : [];
  const alikeLinked = ask && askedAsNew(ask) ? similarRacers(ask.name, data.racerList.filter((r) => r.linkedTo)) : [];
  // Linking them to a racer they didn't pick themselves renames that racer (engine: approveSignup).
  const target = ask && link !== ask.claimedRacerId ? data.racerList.find((r) => r.id === link) : undefined;
  const nameTaken = !!ask && data.racerList.some((r) => r.id !== link && r.name.toLowerCase() === ask.name.toLowerCase());
  return (
    <>
      <Card title={`Sign-ups (${data.queue.length})`}>
        {data.queue.length === 0 && <p className="text-sm text-muted">Nobody waiting.</p>}
        {data.queue.map((q) => (
          <div key={q.id} className="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-bg p-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 font-bold">{q.name}{askedAsNew(q) && <NewRacerTag />}</div>
              <div className="text-xs text-muted">
                {q.isRacer ? "Racing" : "Betting only"}
                {q.listName && ` · says they're ${q.listName}`}
                {q.duplicateClaim && <b className="text-orange"> · RACER ALREADY CLAIMED</b>}
                {lookalikes(q).length > 0 && <b className="text-orange"> · LOOKS LIKE {lookalikes(q)[0].name.toUpperCase()}</b>}
              </div>
            </div>
            <Btn
              className="btn-gold h-9 text-sm"
              onClick={() => {
                setLink(!q.isRacer ? "" : q.claimedRacerId ?? (lookalikes(q).length ? "?" : "new"));
                setAsk(q);
              }}
            >
              Approve
            </Btn>
            <Btn className="btn-ghost h-9 text-sm" onClick={() => quiet(run("rejectSignup", { userId: q.id }, "Rejected"))}>Reject</Btn>
          </div>
        ))}
      </Card>
      <Card title={`Top-up requests (${data.topUps.length})`}>
        {data.topUps.length === 0 && <p className="text-sm text-muted">None.</p>}
        {data.topUps.map((t) => (
          <div key={t.id} className="mb-2 flex flex-wrap items-center gap-2 rounded-xl bg-bg p-3">
            <div className="flex-1">
              <b>{t.name}</b> says they paid <b className="text-gold">{euro(t.amountCents)}</b>
              <div className="text-xs text-muted">{timeIE(t.at)}</div>
            </div>
            <input
              aria-label="Amount received"
              className="input h-9 w-24 py-1"
              value={amounts[t.id] ?? (t.amountCents / 100).toFixed(2)}
              onChange={(e) => setAmounts({ ...amounts, [t.id]: e.target.value })}
            />
            <Btn
              className="btn-gold h-9 text-sm"
              onClick={() =>
                quiet(run("topUp", { userId: t.userId, requestId: t.id, amountCents: toCents(amounts[t.id] ?? String(t.amountCents / 100)) }, "Credited"))
              }
            >
              Credit
            </Btn>
            <Btn className="btn-ghost h-9 text-sm" onClick={() => quiet(run("dismissTopUp", { requestId: t.id }))}>Dismiss</Btn>
          </div>
        ))}
      </Card>
      <Confirm
        open={!!ask}
        title={`Have you received ${euro(data.event.signupCents)} from ${ask?.name}?`}
        body={
          <>
            Approving credits {euro(data.event.signupBalanceCents)} to them and{" "}
            {euro(data.event.signupCents - data.event.signupBalanceCents)} to the charity.
            {ask && askedAsNew(ask) && (
              <div className="mt-3 rounded-xl border-2 border-orange p-3">
                <NewRacerTag />
                <p className="mt-2 font-bold text-orange">
                  {ask.name} asked to be added as a new racer.{" "}
                  {alike.length > 0 ? "Is this them?" : alikeLinked.length > 0 ? "" : "No similar names found, but check the list below before you approve."}
                </p>
                {alikeLinked.map((r) => (
                  <p key={r.id} className="mt-1 text-sm">{r.name} is on the list too, but linked to {r.linkedTo}&apos;s account.</p>
                ))}
                {alike.length > 0 && <div className="mt-2 flex flex-col gap-2">
                  {[...alike.map((r) => ({ id: r.id, label: `Yes, they're ${r.name}` })), { id: "new", label: `No, add ${ask.name} as a new racer` }].map((o) => (
                    <Btn
                      key={o.id}
                      aria-pressed={link === o.id}
                      className={`rounded-xl px-3 py-2 text-left font-bold text-ink ${link === o.id ? "bg-cardhi ring-2 ring-gold" : "bg-bg"}`}
                      onClick={() => setLink(o.id)}
                    >
                      {o.label}
                    </Btn>
                  ))}
                </div>}
              </div>
            )}
            <label className="label mt-3 block" htmlFor="link">LINK TO RACER</label>
            <select id="link" className="input" value={link} onChange={(e) => setLink(e.target.value)}>
              {link === "?" && <option value="?" disabled>Choose…</option>}
              <option value="">Not racing (betting only)</option>
              <option value="new">New racer: {ask?.name}</option>
              {data.racerList.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.linkedTo ? ` (linked to ${r.linkedTo})` : ""}
                </option>
              ))}
            </select>
            {ask && target && !target.linkedTo && target.name !== ask.name && (
              <p className="mt-2 text-sm">
                {nameTaken ? (
                  <>Another racer is already called {ask.name}, so this one stays <b className="text-ink">{target.name}</b>.</>
                ) : (
                  <><b className="text-ink">{target.name}</b> will be renamed <b className="text-ink">{ask.name}</b>. Same racer, so their heats, rating and bets stay.</>
                )}
              </p>
            )}
          </>
        }
        busy={link === "?"}
        confirmLabel="Yes, approve"
        onClose={() => setAsk(null)}
        onConfirm={async () => {
          if (ask) await quiet(run("approveSignup", { userId: ask.id, racer: link || null }, `${ask.name} approved`));
          setAsk(null);
        }}
      />
    </>
  );
}

// ---------- Rounds ----------
function RoundsTab({ data }: { data: Admin }) {
  const draft = data.rounds.find((r) => r.status === "DRAFT");
  const published = data.rounds.filter((r) => r.status === "PUBLISHED");
  return (
    <>
      {draft ? (
        <DraftEditor key={draft.id + draft.heats.map((h) => h.id + h.racerIds.join()).join()} draft={draft} data={data} />
      ) : (
        <Card title="Next round">
          <p className="mb-3 text-sm text-muted">
            {published.length === 0
              ? "Round 1 is a random draw of everyone racing this year. If there are more than 32, it's the 32 who get through the time trials and sudden death (set that up in Racing, Time Trial). Edit it freely before publishing."
              : "The draft starts with the top 2 from each heat. Add, remove or move anyone before publishing. Every heat in the last round must be Approved."}
          </p>
          <Btn className="btn-gold" onClick={() => quiet(run("draftRound", {}, "Draft ready"))}>Draft {published.length === 0 ? "Round 1" : "next round"}</Btn>
        </Card>
      )}
      <Risk data={data} />
      {published.map((r) => (
        <Card key={r.id} title={`${r.label} (published)`}>
          {r.heats.map((h) => (
            <PublishedHeat key={h.id} heat={h} data={data} />
          ))}
        </Card>
      ))}
    </>
  );
}

function Risk({ data }: { data: Admin }) {
  const r = data.risk;
  const total = r.draftCents + r.unsettledCents + r.customCents + r.projectedLaterCents;
  const pct = Math.min(100, (total / Math.max(1, r.budgetCents)) * 100);
  return (
    <Card title="Risk meter (worst case)">
      <dl className="grid grid-cols-2 gap-y-1 text-sm">
        <dt className="text-muted">This draft round</dt><dd className="text-right font-bold">{euro(r.draftCents)}</dd>
        <dt className="text-muted">Published heats still running</dt><dd className="text-right font-bold">{euro(r.unsettledCents)}</dd>
        <dt className="text-muted">Custom races still running</dt><dd className="text-right font-bold">{euro(r.customCents)}</dd>
        <dt className="text-muted">Later rounds (default b, estimate)</dt><dd className="text-right font-bold">{euro(r.projectedLaterCents)}</dd>
        <dt className="text-muted">House result so far</dt><dd className={`text-right font-bold ${r.houseSoFarCents < 0 ? "text-orange" : "text-go"}`}>{euro(r.houseSoFarCents)}</dd>
        <dt className="font-bold">Total vs budget</dt><dd className="text-right font-display">{euro(total)} / {euro(r.budgetCents)}</dd>
      </dl>
      <div className="mt-2 h-3 rounded-full bg-bg p-0.5" role="img" aria-label={`${Math.round(pct)}% of risk budget`}>
        <div className={`h-full rounded-full ${total > r.budgetCents ? "bg-pink" : "bg-go"}`} style={{ width: `${pct}%` }} />
      </div>
    </Card>
  );
}

function DraftEditor({ draft, data }: { draft: Admin["rounds"][number]; data: Admin }) {
  const [heats, setHeats] = useState(draft.heats.map((h) => ({ id: h.id, number: h.number, racerIds: h.racerIds, b: h.b })));
  const [roundB, setRoundB] = useState(draft.heats[0]?.b ?? 10);
  const [extra, setExtra] = useState<{ id: string; name: string; rating: number }[]>([]);
  const list = [...data.racerList, ...extra.filter((x) => !data.racerList.some((r) => r.id === x.id))];
  const name = (id: string) => list.find((r) => r.id === id)?.name ?? "?";
  const placed = new Set(heats.flatMap((h) => h.racerIds));
  const unplaced = list.filter((r) => !placed.has(r.id) && ("racing" in r ? r.racing : true));
  const ratings = Object.fromEntries(list.map((r) => [r.id, r.rating]));
  const [newName, setNewName] = useState("");
  const [newHeat, setNewHeat] = useState(heats[0]?.id ?? "");
  async function addNew() {
    const r = await run<{ id: string; name: string; rating: number }>("addRacer", { name: newName }, `${newName.trim()} added to the racer list`);
    if (!r) return;
    setExtra((x) => [...x, r]);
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
  const save = () => run("saveDraft", { roundId: draft.id, heats: heats.map(({ id, racerIds, b }) => ({ id, racerIds, b })) });

  return (
    <Card title={`Draft: ${draft.label}`}>
      <div className="mb-3">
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
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {heats.map((h) => (
          <div key={h.id} className={`rounded-xl bg-bg p-3 ${h.racerIds.length > 4 ? "ring-2 ring-pink" : ""}`}>
            <div className="mb-2 flex items-center justify-between">
              <span className="font-display text-gold">HEAT {h.number}</span>
              <label className="flex items-center gap-1 text-xs text-muted">
                b
                <input
                  className="input h-8 w-16 py-0 text-sm"
                  type="number"
                  value={h.b}
                  onChange={(e) => setHeats((hs) => hs.map((x) => (x.id === h.id ? { ...x, b: Number(e.target.value) } : x)))}
                />
              </label>
            </div>
            {h.racerIds.map((id) => (
              <div key={id} className="mb-1 flex items-center gap-2 text-sm">
                <span className="flex-1 truncate font-bold">{name(id)} <span className="text-xs text-dim">★{ratings[id]}</span></span>
                <select
                  aria-label={`Move ${name(id)}`}
                  className="rounded bg-panel px-1 py-1 text-xs"
                  value={h.id}
                  onChange={(e) => (e.target.value === "_out" ? setHeats((hs) => hs.map((x) => ({ ...x, racerIds: x.racerIds.filter((r) => r !== id) }))) : move(id, e.target.value))}
                >
                  {heats.map((x) => <option key={x.id} value={x.id}>Heat {x.number}</option>)}
                  <option value="_out">Remove</option>
                </select>
              </div>
            ))}
            <div className="mt-1 text-xs text-dim">{h.racerIds.length} racers · worst case {euro(Math.round(wc(h)))}</div>
          </div>
        ))}
      </div>
      {unplaced.length > 0 && (
        <div className="mt-3 rounded-xl border-2 border-dashed border-orange p-3">
          <div className="label mb-2 text-orange">RACERS NOT IN A HEAT ({unplaced.length})</div>
          {unplaced.map((u) => (
            <div key={u.id} className="mb-1 flex items-center gap-2 text-sm">
              <span className="flex-1">{u.name}</span>
              <select aria-label={`Place ${u.name}`} className="rounded bg-panel px-1 py-1 text-xs" defaultValue="" onChange={(e) => e.target.value && move(u.id, e.target.value)}>
                <option value="">Add to…</option>
                {heats.map((x) => <option key={x.id} value={x.id}>Heat {x.number}</option>)}
              </select>
            </div>
          ))}
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-bg p-3">
        <input aria-label="New racer name" className="input h-9 flex-1 py-1 text-sm" placeholder="Someone new? Type their name" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <select aria-label="Into heat" className="rounded bg-panel px-1 py-2 text-xs" value={newHeat} onChange={(e) => setNewHeat(e.target.value)}>
          {heats.map((x) => <option key={x.id} value={x.id}>Heat {x.number}</option>)}
        </select>
        <Btn className="btn-gold h-9 text-sm" disabled={!newName.trim()} onClick={() => quiet(addNew())}>Add</Btn>
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Btn className="btn-ghost" onClick={() => quiet(save().then(() => toast.ok("Saved")))}>Save</Btn>
        <Btn className="btn-ghost" onClick={() => quiet(save().then(() => run("addDraftHeat", { roundId: draft.id })))}>Add heat</Btn>
        <Btn className="btn-ghost" onClick={() => quiet(run("draftRound", {}, "Redrawn"))}>Redraw</Btn>
        <Btn
          className="btn-gold"
          onClick={() => quiet(save().then(() => run("publishRound", { roundId: draft.id }, "Published: all heats are open")))}
        >
          Publish round
        </Btn>
      </div>
    </Card>
  );
}

function PublishedHeat({ heat, data }: { heat: Admin["rounds"][number]["heats"][number]; data: Admin }) {
  const [editing, setEditing] = useState(false);
  const [ids, setIds] = useState(heat.racerIds);
  const racers = data.racerList;
  const name = (id: string) => racers.find((r) => r.id === id)?.name ?? "?";
  const editable = heat.state === "OPEN" || heat.state === "LOCKED";
  return (
    <div className="mb-2 rounded-xl bg-bg p-3 text-sm">
      <div className="flex items-center justify-between">
        <span className="font-display text-gold">HEAT {heat.number}</span>
        <StateBadge state={heat.state} />
      </div>
      {!editing ? (
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">{heat.racerIds.map(name).join(", ")} · b {heat.b}</span>
          {editable && <Btn className="text-xs text-cyan underline" onClick={() => setEditing(true)}>Edit racers</Btn>}
        </div>
      ) : (
        <div className="mt-2 flex flex-col gap-1">
          {ids.map((id, i) => (
            <select key={i} aria-label={`Racer ${i + 1}`} className="rounded bg-panel p-1" value={id} onChange={(e) => setIds(ids.map((x, j) => (j === i ? e.target.value : x)))}>
              {racers.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </select>
          ))}
          <p className="text-xs text-orange">Saving refunds every bet on this heat in full, fee included.</p>
          <div className="flex gap-2">
            <Btn className="btn-ghost h-9 text-sm" onClick={() => setEditing(false)}>Cancel</Btn>
            <Btn className="btn-gold h-9 text-sm" onClick={() => quiet(run("editHeat", { heatId: heat.id, racerIds: ids }, "Heat edited, bets refunded").then(() => setEditing(false)))}>Save</Btn>
          </div>
        </div>
      )}
    </div>
  );
}

// ---------- Wiis ----------
function WiisTab({ data, board }: { data: Admin; board: PublicState }) {
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  const queue = board.upNext.map((id) => board.heats.find((h) => h.id === id)!).filter(Boolean);
  return (
    <>
      <Card title="Now racing">
        <div className="grid grid-cols-2 gap-2">
          {(["WII1", "WII2"] as const).map((s) => {
            const h = board.heats.find((x) => x.wiiSlot === s);
            return (
              <div key={s} className="flex flex-col gap-1 rounded-xl bg-bg p-3">
                <div className="font-display text-gold">{board.event.wiiNames[s].toUpperCase()}</div>
                <div className="font-bold">{h ? h.label : "Idle"}</div>
                {h && <StateBadge state={h.state} lockedBy={h.lockedBy} />}
                {h?.state === "APPROVED" && (
                  <Btn className="btn-gold mt-1 h-9 text-sm" onClick={() => quiet(run("dismissWii", { slot: s }, "Next heat loaded"))}>
                    Done · next heat
                  </Btn>
                )}
              </div>
            );
          })}
        </div>
        <Btn className="btn-ghost mt-3 h-9 text-sm" onClick={() => quiet(run("swapWiis"))}>Swap {board.event.wiiNames.WII1} ⇄ {board.event.wiiNames.WII2}</Btn>
        <p className="mt-2 text-xs text-muted">
          Approved results stay on their Wii until someone taps Done. Then the first heat in Up next loads automatically.
        </p>
      </Card>
      <Card title={`Up next (${queue.length})`}>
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
              <Btn className="h-9 rounded-lg bg-panel px-2 text-xs font-extrabold text-muted" onClick={() => quiet(run("setWii", { heatId: h.id, slot: "WII1" }))}>Put on {board.event.wiiNames.WII1} now</Btn>
              <Btn className="h-9 rounded-lg bg-panel px-2 text-xs font-extrabold text-muted" onClick={() => quiet(run("setWii", { heatId: h.id, slot: "WII2" }))}>Put on {board.event.wiiNames.WII2} now</Btn>
            </div>
          </div>
        ))}
      </Card>
      <CustomRace data={data} names={board.event.wiiNames} />
    </>
  );
}

function CustomRace({ data, names }: { data: Admin; names: PublicState["event"]["wiiNames"] }) {
  const [label, setLabel] = useState("Tie-breaker");
  const [ids, setIds] = useState<string[]>(["", ""]);
  const [chances, setChances] = useState<string[]>(["", ""]);
  const [noBets, setNoBets] = useState(false);
  const [b, setB] = useState(10);
  const [newName, setNewName] = useState("");
  const [extra, setExtra] = useState<{ id: string; name: string }[]>([]);
  const list = [...data.racerList, ...extra.filter((x) => !data.racerList.some((r) => r.id === x.id))];
  const picked = ids.filter(Boolean);
  const filled = chances.slice(0, ids.length).filter((c) => c.trim() !== "");
  const total = filled.reduce((s, c) => s + (parseFloat(c) || 0), 0);
  const setAt = <T,>(xs: T[], i: number, v: T) => xs.map((x, j) => (j === i ? v : x));

  // Live house-risk advice (no restriction): worst case from the chances typed, or ratings if blank.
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
    <Card title="Custom race (tie-breaker, knockout, anything)">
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
              placeholder="rating"
              value={chances[i] ?? ""}
              onChange={(e) => setChances(setAt(chances, i, e.target.value))}
            />
          )}
        </div>
      ))}
      <div className="mb-3 flex flex-wrap gap-2">
        {ids.length < 4 && (
          <Btn className="btn-ghost h-9 text-sm" onClick={() => { setIds([...ids, ""]); setChances([...chances, ""]); }}>+ Racer</Btn>
        )}
        {ids.length > 2 && (
          <Btn className="btn-ghost h-9 text-sm" onClick={() => { setIds(ids.slice(0, -1)); setChances(chances.slice(0, ids.length - 1)); }}>− Racer</Btn>
        )}
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input aria-label="New racer name" className="input h-9 flex-1 py-1 text-sm" placeholder="Someone new? Type their name" value={newName} onChange={(e) => setNewName(e.target.value)} />
        <Btn className="btn-ghost h-9 text-sm" disabled={!newName.trim()} onClick={() => quiet(addNew())}>Add to race</Btn>
      </div>
      {!noBets && (
        <p className="mb-2 text-xs text-muted">
          {filled.length === 0
            ? "Leave chances blank to price from ratings."
            : filled.length < ids.length
              ? "Give every racer a chance, or leave them all blank."
              : `Chances add up to ${total}%${Math.abs(total - 100) > 0.5 ? ", so they'll be scaled to 100%" : ""}.`}
        </p>
      )}
      {!noBets && worstCents != null && (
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
        {!noBets && (
          <label className="flex items-center gap-1 text-xs text-muted">
            b
            <input className="input h-8 w-16 py-0 text-sm" type="number" value={b} onChange={(e) => setB(Number(e.target.value))} />
          </label>
        )}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {(["WII1", "WII2", "UP_NEXT"] as const).map((p) => (
          <Btn
            key={p}
            className={p === "UP_NEXT" ? "btn-ghost h-10 text-sm" : "btn-gold h-10 text-sm"}
            disabled={picked.length !== ids.length || picked.length < 2}
            onClick={() => quiet(create(p))}
          >
            {p === "UP_NEXT" ? "Top of Up next" : `On ${names[p]} now`}
          </Btn>
        ))}
      </div>
    </Card>
  );
}

// ---------- Results ----------
function ResultsTab({ board }: { board: PublicState }) {
  const tentative = board.heats.filter((h) => h.state === "TENTATIVE");
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  if (!tentative.length) return <Empty>No results waiting for approval.</Empty>;
  return (
    <>
      {tentative.map((h) => {
        const r = h.result!;
        const paid = r.payouts.reduce((s, p) => s + p.payoutCents, 0);
        return (
          <Card key={h.id} title={h.label}>
            <ol className="mb-2 text-sm">
              {r.order.map((id, i) => <li key={id}><b className="text-gold">{i + 1}.</b> {name(id)}</li>)}
            </ol>
            <p className="text-xs text-muted">Submitted by <b className="text-ink">{r.submittedBy}</b> at {timeIE(r.submittedAt)}</p>
            <p className="text-xs"><span className="text-go">✓ {r.confirms.join(", ") || "no confirms"}</span> · <span className="text-orange">⚑ {r.contests.join(", ") || "no contests"}</span></p>
            <p className="mt-2 text-sm">
              Payouts {euro(paid)} to {r.payouts.length} bets · house result <b className={r.houseCents >= 0 ? "text-go" : "text-orange"}>{euro(r.houseCents)}</b>
            </p>
            <ul className="mt-1 text-xs text-muted">
              {r.payouts.map((p) => <li key={p.betId}>{p.userName}: {LINE_LABEL[p.line as "WIN"]} {p.racerName} → {euro(p.payoutCents)}</li>)}
            </ul>
            <Btn className="btn-gold mt-3 w-full" onClick={() => quiet(run("approveResult", { heatId: h.id }, `${h.label} approved and settled`))}>Approve</Btn>
          </Card>
        );
      })}
    </>
  );
}

// ---------- Money ----------
function MoneyTab({ data }: { data: Admin }) {
  const approved = data.users.filter((u) => u.status === "APPROVED");
  const [who, setWho] = useState("");
  const [amt, setAmt] = useState("");
  const [adjWho, setAdjWho] = useState("CHARITY");
  const [adjAmt, setAdjAmt] = useState("");
  const [note, setNote] = useState("");
  const [freeze, setFreeze] = useState(false);
  const [refund, setRefund] = useState(false);
  const negative = data.users.filter((u) => u.balanceCents < 0);
  const inv = data.invariants;
  return (
    <>
      {negative.length > 0 && (
        <Card title="Negative balances (can't bet)">
          {negative.map((u) => <p key={u.id} className="text-sm"><b>{u.name}</b> <span className="text-pink">{euro(u.balanceCents)}</span></p>)}
        </Card>
      )}
      <Card title="Top up">
        <div className="flex flex-col gap-2">
          <select aria-label="Person" className="input" value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="">Pick a person</option>
            {approved.map((u) => <option key={u.id} value={u.id}>{u.name} ({euro(u.balanceCents)})</option>)}
          </select>
          <input aria-label="Amount" className="input" inputMode="decimal" placeholder="€ amount received" value={amt} onChange={(e) => setAmt(e.target.value)} />
          <Btn
            className="btn-gold"
            disabled={!who || !(toCents(amt) > 0)}
            onClick={() => quiet(run("topUp", { userId: who, amountCents: toCents(amt) }, "Credited").then(() => setAmt("")))}
          >
            Credit {amt && toCents(amt) > 0 ? euro(toCents(amt)) : ""}
          </Btn>
        </div>
      </Card>
      <Card title="Adjustment (note required)">
        <div className="flex flex-col gap-2">
          <select aria-label="Account" className="input" value={adjWho} onChange={(e) => setAdjWho(e.target.value)}>
            <option value="CHARITY">The charity total</option>
            {data.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
          </select>
          <input aria-label="Amount, negative to remove" className="input" inputMode="decimal" placeholder="€ amount (use − to remove)" value={adjAmt} onChange={(e) => setAdjAmt(e.target.value)} />
          <input aria-label="Note" className="input" placeholder="Note" value={note} onChange={(e) => setNote(e.target.value)} />
          <Btn
            className="btn-gold"
            disabled={!note.trim() || !toCents(adjAmt)}
            onClick={() =>
              quiet(
                run("adjust", { userId: adjWho === "CHARITY" ? null : adjWho, amountCents: toCents(adjAmt.replace("−", "-")), note }, "Adjusted").then(() => {
                  setAdjAmt("");
                  setNote("");
                }),
              )
            }
          >
            Apply adjustment
          </Btn>
        </div>
      </Card>
      <Card title="Emergency">
        <div className="grid grid-cols-2 gap-2">
          <Btn className="btn-pink" onClick={() => setFreeze(true)}>Freeze all betting</Btn>
          <Btn className="btn-ghost" onClick={() => setRefund(true)}>Refund all open bets ({data.openBetCount})</Btn>
        </div>
      </Card>
      <Card title="Ledger check">
        <dl className="grid grid-cols-2 gap-y-1 text-sm">
          <dt className="text-muted">Money in (sign-ups, top-ups, adjustments)</dt><dd className="text-right">{euro(inv.moneyIn)}</dd>
          <dt className="text-muted">All balances</dt><dd className="text-right">{euro(inv.balances)}</dd>
          <dt className="text-muted">Charity total</dt><dd className="text-right">{euro(inv.charity)}</dd>
          <dt className="text-muted">Paid out</dt><dd className="text-right">{euro(inv.paidOut)}</dd>
          <dt className="text-muted">Held in open markets</dt><dd className="text-right">{euro(inv.held)}</dd>
          <dt className="font-bold">Balanced</dt><dd className={`text-right font-bold ${inv.balanced && inv.ledgerMatchesBalances ? "text-go" : "text-pink"}`}>{inv.balanced && inv.ledgerMatchesBalances ? "Yes" : "NO"}</dd>
        </dl>
      </Card>
      <Confirm open={freeze} title="Freeze all betting?" body="Locks every open heat at once." confirmLabel="Freeze" onClose={() => setFreeze(false)} onConfirm={() => quiet(run("freezeAll", {}, "All heats locked").then(() => setFreeze(false)))} />
      <Confirm open={refund} title="Refund all open bets?" body={`Refunds ${data.openBetCount} unsettled bets in full, fee included.`} confirmLabel="Refund all" onClose={() => setRefund(false)} onConfirm={() => quiet(run("refundAll", {}, "Refunded").then(() => setRefund(false)))} />
    </>
  );
}

// ---------- People ----------
function PeopleTab({ data }: { data: Admin }) {
  const [q, setQ] = useState("");
  const users = data.users.filter((u) => u.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <Card title={`People (${data.users.length})`}>
      <input aria-label="Search" className="input mb-3" placeholder="Search" value={q} onChange={(e) => setQ(e.target.value)} />
      {users.map((u) => (
        <div key={u.id} className="mb-2 rounded-xl bg-bg p-3 text-sm">
          <div className="flex items-center gap-2">
            <Avatar user={{ id: u.id, name: u.name, photo: null }} size={24} />
            <b className="flex-1">{u.name}</b>
            <span className={u.balanceCents < 0 ? "text-pink" : ""}>{euro(u.balanceCents)}</span>
          </div>
          <div className="mt-1 text-xs text-muted">
            {u.status}
            {u.email ? ` · ${u.email}` : ""}
            {u.revolutHandle ? ` · Revolut ${u.revolutHandle}` : ""}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <select aria-label="Role" className="rounded bg-panel p-1 text-xs" value={u.role} onChange={(e) => quiet(run("setRole", { userId: u.id, role: e.target.value }, "Role updated"))}>
              <option value="USER">User</option>
              <option value="MARSHAL">Marshal</option>
              <option value="ADMIN">Admin</option>
            </select>
            {u.status === "APPROVED" && (
              <select aria-label="Linked racer" className="rounded bg-panel p-1 text-xs" value={u.listId ?? ""} onChange={(e) => quiet(run("matchRacer", { userId: u.id, entryId: e.target.value || null }, e.target.value ? "Linked" : "Unlinked"))}>
                <option value="">Not linked to a racer</option>
                {data.racerList.map((e) => (
                  <option key={e.id} value={e.id} disabled={!!e.linkedUserId && e.linkedUserId !== u.id}>
                    {e.name}{e.linkedUserId && e.linkedUserId !== u.id ? ` (linked to ${e.linkedTo})` : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      ))}
    </Card>
  );
}

// ---------- Racer list ----------
function ListTab({ data }: { data: Admin }) {
  const [csv, setCsv] = useState("");
  const [nm, setNm] = useState("");
  const [rt, setRt] = useState("");
  const unlinked = data.racerList.filter((r) => r.racing && !r.linkedUserId);
  return (
    <>
      <Card title="Add a racer">
        <div className="flex flex-wrap gap-2">
          <input aria-label="Name" className="input flex-1" placeholder="Name" value={nm} onChange={(e) => setNm(e.target.value)} />
          <input aria-label="Rating" className="input w-24" inputMode="decimal" placeholder="Rating" value={rt} onChange={(e) => setRt(e.target.value)} />
          <Btn
            className="btn-gold"
            disabled={!nm.trim()}
            onClick={() => quiet(run("addRacer", { name: nm, rating: rt ? parseFloat(rt) : null }, `${nm.trim()} added`).then(() => { setNm(""); setRt(""); }))}
          >
            Add
          </Btn>
        </div>
        <p className="mt-2 text-xs text-muted">Racers ticked In draw go into the Round 1 draw. Everyone else is here for their past results. People link to their racer when you approve them.</p>
      </Card>
      <Card title="Upload racer CSV (name, rating)">
        <textarea aria-label="CSV" className="input mb-2 h-40 font-mono text-xs" placeholder={"name,rating\nNiamh,6\nPeter,4"} value={csv} onChange={(e) => setCsv(e.target.value)} />
        <div className="flex gap-2">
          <label className="btn-ghost cursor-pointer">
            Choose file
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setCsv(await f.text()); }} />
          </label>
          <Btn className="btn-gold" disabled={!csv.trim()} onClick={() => quiet(run<{ added: number; updated: number }>("racerList", { csv }).then((r) => { toast.ok(`Added ${r?.added}, updated ${r?.updated}`); setCsv(""); }))}>Upload</Btn>
        </div>
        <p className="mt-2 text-xs text-muted">Ratings must be above 0. Blank means the default (5). Ratings are dummy values for the beta.</p>
      </Card>
      <PastResultsCard />
      <Card title={`Racers (${data.racerList.length}) · ${data.racerList.filter((r) => r.racing).length} in draw · ${unlinked.length} not linked to an account`}>
        {data.racerList.map((e) => (
          <div key={e.id} className="flex items-center justify-between gap-2 border-b border-line py-1.5 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <b className="truncate">{e.name}</b>
              <input
                aria-label={`Rating for ${e.name}`}
                className="w-14 rounded bg-panel px-1 py-0.5 text-xs"
                defaultValue={e.rating}
                inputMode="decimal"
                onBlur={(ev) => {
                  const v = parseFloat(ev.target.value);
                  if (v !== e.rating) quiet(run("updateRacer", { id: e.id, rating: v }, "Rating saved"));
                }}
              />
            </span>
            <span className="flex shrink-0 items-center gap-2 text-xs">
              <label className="flex items-center gap-1 text-muted">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-[#3DFFA0]"
                  checked={e.racing}
                  onChange={(ev) => quiet(run("updateRacer", { id: e.id, racing: ev.target.checked }, `${e.name} ${ev.target.checked ? "is in" : "is out of"} the draw`))}
                />
                In draw
              </label>
              {e.linkedTo ? (
                <span className="text-go">✓ {e.linkedTo}</span>
              ) : !e.racing && !e.pendingClaims ? null : (
                <span className="rounded bg-orange px-1.5 font-extrabold text-bg">UNLINKED{e.pendingClaims ? ` · ${e.pendingClaims} claim pending` : ""}</span>
              )}
              <Btn className="text-pink underline" onClick={() => quiet(run("deleteRacerEntry", { id: e.id }))}>Delete</Btn>
            </span>
          </div>
        ))}
      </Card>
    </>
  );
}

type PastCheck = { years: number[]; matched: number; added: string[]; similar: { name: string; listed: string[] }[] };

/** Past tournaments: check first, then load. Ratings follow from Kart IQ. */
function PastResultsCard() {
  const [csv, setCsv] = useState("");
  const [found, setFound] = useState<PastCheck | null>(null);
  const edit = (v: string) => { setCsv(v); setFound(null); };
  return (
    <Card title="Past results (Kart IQ and badges)">
      <textarea
        aria-label="Past results CSV"
        className="input mb-2 h-40 font-mono text-xs"
        placeholder={"name,2024,2025\nTotal racers,~30,32\nNiamh,1,4\nPeter,,2"}
        value={csv}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="flex gap-2">
        <label className="btn-ghost cursor-pointer">
          Choose file
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) edit(await f.text()); }} />
        </label>
        <Btn className="btn-gold" disabled={!csv.trim()} onClick={() => quiet(run<PastCheck>("pastResults", { csv, check: true }).then((r) => setFound(r ?? null)))}>Check</Btn>
      </div>
      {found && (
        <div className="mt-3 rounded-xl bg-bg p-3 text-sm">
          <p>
            {found.years.join(", ")}: <b>{found.matched}</b> already on the racer list, <b>{found.added.length}</b> to add, left out of the draw.
          </p>
          {found.similar.length > 0 && (
            <div className="mt-2 text-orange">
              <p className="font-bold">Same person? If so, match the spelling before you load:</p>
              <ul>{found.similar.map((s) => <li key={s.name}>{s.name} (on the list: {s.listed.join(", ")})</li>)}</ul>
            </div>
          )}
          <Btn
            className="btn-gold mt-3 w-full"
            onClick={() => quiet(run<PastCheck>("pastResults", { csv, check: false }, "Past results loaded").then((r) => r && edit("")))}
          >
            Load and set ratings
          </Btn>
        </div>
      )}
      <p className="mt-2 text-xs text-muted">Leave a year blank if they missed it. Put ~ before a total that&apos;s a guess. Loading replaces those years and changes ratings for later draws, but not odds on heats already published.</p>
    </Card>
  );
}

// ---------- Timeline ----------
function TimelineTab({ data, board }: { data: Admin; board: PublicState }) {
  const [heat, setHeat] = useState("");
  const name = (id: unknown) => board.users.find((u) => u.id === id)?.name ?? String(id ?? "");
  const racerName = (id: unknown) => board.racers.find((u) => u.id === id)?.name ?? String(id ?? "");
  const items = data.timeline.filter((t) => !heat || t.heatId === heat);
  const describe = (t: Admin["timeline"][number]) => {
    const p = (t.payload ?? {}) as Record<string, any>;
    switch (t.type) {
      case "bet": return `${p.user}: ${euro(p.stakeCents)} ${LINE_LABEL[p.line as "WIN"]} ${p.racer} @ ${p.odds}, pays ${euro(p.payoutCents)}`;
      case "result_submitted": case "result_approved": case "result_edited":
        return `${t.type.replace("result_", "Result ")}: ${(p.order ?? []).map(racerName).join(", ")}${p.house != null ? ` · house ${euro(p.house)}` : ""}`;
      case "topup": return `Top-up ${euro(p.amountCents)} to ${name(p.userId)}`;
      case "adjustment": return `Adjustment ${euro(p.amountCents)} to ${p.userId ? name(p.userId) : "charity"}: ${p.note}`;
      case "approve_signup": case "reject_signup": case "set_role": case "match_racer": case "set_racer": case "paid":
        return `${t.type.replace(/_/g, " ")}: ${name(p.userId)}${p.role ? ` → ${p.role}` : ""}${p.amountCents != null ? ` ${euro(p.amountCents)}` : ""}`;
      default: return `${t.type.replace(/_/g, " ")} ${Object.keys(p).length ? JSON.stringify(p) : ""}`;
    }
  };
  return (
    <Card title="Timeline">
      <select aria-label="Filter by heat" className="input mb-3" value={heat} onChange={(e) => setHeat(e.target.value)}>
        <option value="">Everything</option>
        {board.heats.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}
      </select>
      <ul className="flex flex-col gap-1 text-sm">
        {items.map((t) => {
          const h = board.heats.find((x) => x.id === t.heatId);
          return (
            <li key={t.id} className="flex items-start justify-between gap-2 border-b border-line py-1.5">
              <span>
                <span className="text-xs text-dim">{timeIE(t.at)}{h ? ` · ${h.label}` : ""}{t.actor ? ` · ${t.actor}` : ""}</span>
                <br />
                {describe(t)}
              </span>
              {t.betOpen && (
                <Btn className="shrink-0 text-xs font-bold text-pink underline" onClick={() => quiet(run("voidBet", { betId: (t.payload as any).betId }, "Bet voided and refunded"))}>
                  Void
                </Btn>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

// ---------- Settings ----------
function SettingsTab({ data }: { data: Admin }) {
  const ev = data.event;
  const [s, setS] = useState({
    revolutUrl: ev.revolutUrl,
    target: (ev.targetCents / 100).toString(),
    budget: (ev.riskBudgetCents / 100).toString(),
    stakes: ev.stakeButtonsCents.map((c) => (c / 100).toString()),
    startsAt: ev.startsAt ? toLocalInput(new Date(ev.startsAt)) : "",
    wii1Name: ev.wii1Name,
    wii2Name: ev.wii2Name,
    leaderboardBy: ev.leaderboardBy,
    trialTrack: ev.trialTrack,
  });
  const field = (label: string, value: string, on: (v: string) => void, id: string) => (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input" value={value} onChange={(e) => on(e.target.value)} />
    </div>
  );
  return (
    <Card title="Settings">
      <div className="flex flex-col gap-3">
        {field("REVOLUT LINK", s.revolutUrl, (v) => setS({ ...s, revolutUrl: v }), "rev")}
        {field("FUNDRAISING TARGET (€)", s.target, (v) => setS({ ...s, target: v }), "target")}
        {field("RISK BUDGET (€)", s.budget, (v) => setS({ ...s, budget: v }), "budget")}
        <div>
          <label className="label" htmlFor="starts">START TIME (OPTIONAL, SHOWN BEFORE THE NIGHT STARTS)</label>
          <input id="starts" type="datetime-local" className="input" value={s.startsAt} onChange={(e) => setS({ ...s, startsAt: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="track">TIME TRIAL TRACK (EVERYONE DOES THE SAME ONE)</label>
          <input id="track" className="input" placeholder="e.g. Rainbow Road" maxLength={TRACK_MAX} value={s.trialTrack} onChange={(e) => setS({ ...s, trialTrack: e.target.value })} />
        </div>
        <div>
          <span className="label">WII NAMES (WHAT EVERYONE SEES, E.G. BIG TV)</span>
          <div className="grid grid-cols-2 gap-2">
            <input aria-label="Name for Wii 1" className="input" placeholder="Wii 1" maxLength={WII_NAME_MAX} value={s.wii1Name} onChange={(e) => setS({ ...s, wii1Name: e.target.value })} />
            <input aria-label="Name for Wii 2" className="input" placeholder="Wii 2" maxLength={WII_NAME_MAX} value={s.wii2Name} onChange={(e) => setS({ ...s, wii2Name: e.target.value })} />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="rankby">LEADERBOARD RANKS BY (PHONES AND TV)</label>
          <select id="rankby" className="input" value={s.leaderboardBy} onChange={(e) => setS({ ...s, leaderboardBy: e.target.value as typeof s.leaderboardBy })}>
            <option value="BALANCE">Balance</option>
            <option value="PROFIT">Betting profit (winnings minus stakes)</option>
          </select>
        </div>
        <div>
          <span className="label">STAKE BUTTONS (€)</span>
          <div className="grid grid-cols-3 gap-2">
            {s.stakes.map((v, i) => (
              <input key={i} aria-label={`Stake ${i + 1}`} className="input" value={v} onChange={(e) => setS({ ...s, stakes: s.stakes.map((x, j) => (j === i ? e.target.value : x)) })} />
            ))}
          </div>
        </div>
        <Btn
          className="btn-gold"
          onClick={() =>
            quiet(
              run(
                "settings",
                {
                  settings: {
                    revolutUrl: s.revolutUrl,
                    targetCents: toCents(s.target),
                    riskBudgetCents: toCents(s.budget),
                    stakeButtonsCents: s.stakes.map(toCents),
                    startsAt: s.startsAt ? new Date(s.startsAt).toISOString() : null,
                    wii1Name: s.wii1Name,
                    wii2Name: s.wii2Name,
                    leaderboardBy: s.leaderboardBy,
                    trialTrack: s.trialTrack,
                  },
                },
                "Saved",
              ),
            )
          }
        >
          Save settings
        </Btn>
      </div>
    </Card>
  );
}

// ---------- Night over ----------
function NightTab({ data, charityCents }: { data: Admin; charityCents: number }) {
  const [confirm, setConfirm] = useState(false);
  const [start, setStart] = useState(false);
  const over = data.event.status === "NIGHT_OVER";
  const unpaid = useMemo(() => data.cashOuts.filter((c) => !c.paidAt), [data.cashOuts]);
  const status = data.event.status;
  return (
    <>
      <Card title={`Phase: ${PHASE[status]}`}>
        {status === "PRE_EVENT" ? (
          <>
            <p className="mb-3 text-sm text-muted">
              People can sign up, get approved, top up, add photos and look at the racers. Next up: time trials.
            </p>
            <Btn className="btn-go" onClick={() => quiet(run("setTimeTrials", { on: true }, "Time trials are on ⏱️"))}>Start time trials</Btn>
          </>
        ) : status === "SETUP" ? (
          <>
            <p className="mb-3 text-sm text-muted">
              Anyone can log times, and racers without one see a big banner. Sudden death runs now too. You can draft
              and publish Round 1 so the odds show, but betting and the bracket stay off until you start the night.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <Btn className="btn-go" onClick={() => setStart(true)}>Start the night</Btn>
              <Btn className="text-sm text-muted underline" onClick={() => quiet(run("setTimeTrials", { on: false }, "Back in pre-event"))}>Back to pre-event</Btn>
            </div>
          </>
        ) : status === "LIVE" ? (
          <>
            <p className="mb-3 text-sm text-go">The night is live: betting and racing are open.</p>
            <Btn className="text-sm text-muted underline" onClick={() => quiet(run("backToTimeTrials", {}, "Back in time trials"))}>
              Started by mistake? Back to time trials
            </Btn>
          </>
        ) : (
          <p className="text-sm text-muted">The night is over.</p>
        )}
      </Card>
      <Card title="Night over">
        {over ? (
          <p className="text-go">The night is over. Everyone can cash out from My bets.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Ends betting for good. Everything stays viewable, and everyone gets a Cash out button.</p>
            <Btn className="btn-pink" onClick={() => setConfirm(true)}>Night over</Btn>
          </>
        )}
      </Card>
      <Card title={`Payout list (${unpaid.length} to pay)`}>
        {data.cashOuts.length === 0 && <p className="text-sm text-muted">Nobody has cashed out yet.</p>}
        {data.cashOuts.map((c) => (
          <div key={c.id} className="mb-2 flex items-center justify-between rounded-xl bg-bg p-3 text-sm">
            <span className="min-w-0">
              <b>{c.name}</b> · donated {euro(c.donateCents)}
              {c.revolutHandle && (
                <Btn
                  className="ml-1 font-bold text-cyan underline"
                  onClick={() => navigator.clipboard?.writeText(c.revolutHandle!).then(() => toast.ok(`Copied ${c.revolutHandle}`))}
                >
                  {c.revolutHandle} ⧉
                </Btn>
              )}
            </span>
            {c.paidAt ? (
              <span className="text-go">Paid {euro(c.payoutCents)}</span>
            ) : (
              <Btn className="btn-gold h-9 text-sm" onClick={() => quiet(run("markPaid", { cashOutId: c.id }, "Marked paid"))}>
                Paid {euro(c.payoutCents)}
              </Btn>
            )}
          </div>
        ))}
      </Card>
      <Card title="Messages">
        {data.messages.length === 0 && <p className="text-sm text-muted">None yet.</p>}
        {data.messages.map((s) => (
          <div key={s.id} className="flex items-center justify-between border-b border-line py-1.5 text-sm">
            <span><b>{s.name}:</b> {s.text}</span>
            <Btn className="text-xs text-pink underline" onClick={() => quiet(run("deleteMessage", { betId: s.id }, "Removed"))}>Delete</Btn>
          </div>
        ))}
      </Card>
      <ResetCard data={data} charityCents={charityCents} />
      <Confirm
        open={start}
        title="Start the night?"
        body="Time trials close, betting opens on every published heat, and people can start races."
        confirmLabel="Start"
        onClose={() => setStart(false)}
        onConfirm={() => quiet(run("startNight", {}, "We're live! 🏁").then(() => setStart(false)))}
      />
      <Confirm
        open={confirm}
        title="End the night?"
        body={
          data.openBetCount > 0 ? (
            <>
              <b className="text-orange">{data.openBetCount} bets are still open.</b> Refund them first, or they stay unsettled.
              <Btn className="btn-ghost mt-3 w-full" onClick={() => quiet(run("refundAll", {}, "Open bets refunded"))}>Refund all open bets</Btn>
            </>
          ) : (
            "Betting ends for good. Everyone can cash out."
          )
        }
        confirmLabel="Night over"
        onClose={() => setConfirm(false)}
        onConfirm={() => quiet(run("nightOver", {}, "Night over").then(() => setConfirm(false)))}
      />
    </>
  );
}

/** Wipes the night. Typing the word is the guard: a stray tap can't get past it. */
function ResetCard({ data, charityCents }: { data: Admin; charityCents: number }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const owed = data.users.reduce((s, u) => s + Math.max(0, u.balanceCents), 0);
  const close = () => { setOpen(false); setWord(""); };
  return (
    <Card title="Reset">
      <p className="mb-3 text-sm text-muted">
        Start again from scratch: balances go to €0, everyone needs approving again, and every race, result and bet is deleted.
        Racer names stay.
      </p>
      <Btn className="btn border-2 border-pink text-pink" onClick={() => setOpen(true)}>RESET</Btn>
      <Sheet open={open} onClose={close} title="Reset everything?" back={false}>
        <div className="mb-4 space-y-3 text-sm text-muted">
          <p><b className="text-pink">This can&apos;t be undone.</b></p>
          <p>
            <b className="text-ink">Deleted:</b> all bets and their messages, rounds, races, results, top-ups, payouts and history. That includes{" "}
            {euro(owed)} in balances and the {euro(charityCents)} raised.
          </p>
          <p><b className="text-ink">Unapproved:</b> everyone, admins too. You can still open this panel to approve yourself and the others.</p>
          <p><b className="text-ink">Kept:</b> racer names and ratings, accounts, roles, photos and settings.</p>
        </div>
        <label className="label" htmlFor="reset-word">TYPE RESET TO CONFIRM</label>
        <input
          id="reset-word"
          className="input mb-4 mt-1"
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="characters"
          value={word}
          onChange={(e) => setWord(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-3">
          <Btn className="btn-ghost" onClick={close}>Cancel</Btn>
          <Btn
            className="btn-pink disabled:opacity-40"
            disabled={word.trim().toUpperCase() !== "RESET"}
            onClick={() => quiet(run("resetNight", { confirm: word }, "Reset done. Approve yourself in Queue.").then(close))}
          >
            Reset
          </Btn>
        </div>
      </Sheet>
    </Card>
  );
}
