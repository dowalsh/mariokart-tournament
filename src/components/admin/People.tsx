"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, toCents, type Admin } from "@/components/Staff";
import { toast } from "@/components/Toast";
import { Avatar, Confirm, Empty, Pill } from "@/components/ui";
import { euro } from "@/lib/format";
import { MAX_KART_IQ } from "@/lib/kartIq";
import { Card } from "./Card";
import { OddsStepper } from "./OddsRating";

type Racer = Admin["racerList"][number];
type Account = Admin["users"][number];
/** Someone with an account, a racer, or both. */
export type Someone = { racer?: Racer; user?: Account };

type Repriced = { repriced: string[]; kept: string[] } | null | undefined;
/** What a new number did to the odds. */
const saidSo = (what: string, r: Repriced) =>
  toast.ok(
    [
      `${what} saved.`,
      r?.repriced.length && `New odds in ${r.repriced.join(", ")}.`,
      r?.kept.length && `${r.kept.join(", ")} already ${r.kept.length === 1 ? "has" : "have"} bets, so the odds stay.`,
    ].filter(Boolean).join(" "),
  );

/** Type a number to set it, and it saves when you leave the box. Gold means an admin set it. */
function KartIqBox({ racer: e }: { racer: Racer }) {
  const saved = String(e.kartIq);
  const [iq, setIq] = useState<string | null>(null); // null = not being edited
  async function save(value: number | null) {
    saidSo(`${e.name}'s Kart IQ`, await run<Repriced>("setKartIq", { id: e.id, kartIq: value }));
  }
  function done() {
    if (iq === null) return;
    const v = Number(iq.replace(",", "."));
    setIq(null);
    if (!iq.trim() || iq === saved) return;
    if (!(v >= 0 && v <= MAX_KART_IQ)) return toast.err(`Kart IQ goes from 0 to ${MAX_KART_IQ}.`);
    quiet(save(v));
  }
  return (
    <input
      aria-label={`Kart IQ for ${e.name}`}
      className={`w-14 shrink-0 rounded-lg border-2 bg-panel px-1 py-1 text-center text-base text-cyan outline-none focus:border-cyan ${e.kartIqSet ? "border-gold" : "border-line"}`}
      inputMode="decimal"
      value={iq ?? saved}
      onFocus={(ev) => { setIq(saved); ev.target.select(); }}
      onChange={(ev) => setIq(ev.target.value)}
      onBlur={done}
      onKeyDown={(ev) => ev.key === "Enter" && ev.currentTarget.blur()}
    />
  );
}

/** New racers have no Kart IQ. This sets their odds instead, and only admins see it. */
const OddsRow = ({ racer: e }: { racer: Racer }) => (
  <Row label="ODDS RATING">
    <OddsStepper
      name={e.name}
      value={e.kartIq}
      onChange={(oddsRating) => quiet(run<Repriced>("setOddsRating", { id: e.id, oddsRating }).then((r) => saidSo(`${e.name}'s odds rating`, r)))}
    />
  </Row>
);

const ROLES = [["USER", "Regular"], ["MARSHAL", "Marshal"], ["ADMIN", "Admin"]] as const;
const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex min-h-10 items-center justify-between gap-3"><span className="label shrink-0">{label}</span>{children}</div>
);

/** Everything an admin can change about one person. On their profile, and in Admin > People. */
export function PersonControls({ person: { racer, user }, data, showIq = true }: { person: Someone; data: Admin; showIq?: boolean }) {
  const [role, setRole] = useState<Account["role"] | null>(null); // waiting for a yes
  const [money, setMoney] = useState<null | "topUp" | "adjust">(null);
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [removing, setRemoving] = useState(false);
  const [override, setOverride] = useState<string | null>(null); // racer to link someone who said they're only betting to
  const link = (entryId: string | null) => quiet(run("matchRacer", { userId: user!.id, entryId }, entryId ? "Linked" : "Unlinked"));
  const approved = user?.status === "APPROVED";
  const cents = toCents(amount);
  const name = racer?.name ?? user?.name ?? "";
  const closeMoney = () => { setMoney(null); setAmount(""); setNote(""); };
  const saveRole = (r: Account["role"]) => quiet(run("setRole", { userId: user!.id, role: r }, `${user!.name} is now ${r === "USER" ? "a regular" : r === "MARSHAL" ? "a marshal" : "an admin"}`));
  return (
    <div className="flex flex-col gap-3 text-sm">
      {user?.status === "PENDING" && <p>Waiting for approval. <Link href="/admin" className="font-bold text-violet underline">Approve them in Admin</Link></p>}
      {user?.status === "REJECTED" && (
        <Row label="SIGN-UP REJECTED">
          <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => quiet(run("undoReject", { userId: user.id }, `${user.name} is back in Sign-ups`))}>Undo</Btn>
        </Row>
      )}
      {user?.chosenName && (
        <Row label="SHOWS AS">
          <span className="flex min-w-0 items-center gap-3">
            <b className="truncate">{user.chosenName}</b>
            <Btn className="shrink-0 text-xs text-muted underline" onClick={() => quiet(run("chosenName", { userId: user.id, name: null }, "Back to their usual name"))}>Remove</Btn>
          </span>
        </Row>
      )}
      {racer && !racer.raced && <OddsRow racer={racer} />}
      {racer?.raced && showIq && (
        <Row label="KART IQ">
          <span className="flex items-center gap-3">
            {racer.kartIqSet && <UndoIq racer={racer} />}
            <KartIqBox racer={racer} />
          </span>
        </Row>
      )}
      {racer?.raced && !showIq && racer.kartIqSet && <Row label="KART IQ SET BY HAND"><UndoIq racer={racer} /></Row>}
      {racer && (
        <label className="flex min-h-10 items-center justify-between gap-3">
          <span className="label">IN THE DRAW FOR ROUND 1</span>
          <input
            type="checkbox"
            className="h-6 w-6 accent-[#A98BFF]"
            checked={racer.racing}
            onChange={(ev) => quiet(run("updateRacer", { id: racer.id, racing: ev.target.checked }, `${racer.name} ${ev.target.checked ? "is in" : "is out of"} the draw`))}
          />
        </label>
      )}
      {user && approved && (
        <>
          <div>
            <span className="label">ROLE</span>
            <div role="group" aria-label="Role" className="mt-1 grid grid-cols-3 gap-1 rounded-xl border-2 border-violet p-1">
              {ROLES.map(([r, label]) => (
                <Btn key={r} aria-pressed={user.role === r} className={`h-9 rounded-lg text-sm font-extrabold ${user.role === r ? "bg-violet text-bg" : "text-muted"}`} onClick={() => { if (user.role !== r) return r === "MARSHAL" && user.role === "USER" ? saveRole(r) : setRole(r); }}>
                  {label}
                </Btn>
              ))}
            </div>
          </div>
          <Row label="BALANCE"><b className={`font-display text-lg ${user.balanceCents < 0 ? "text-pink" : ""}`}>{euro(user.balanceCents)}</b></Row>
          {!money ? (
            <div className="grid grid-cols-2 gap-2">
              <Btn className="btn-staff" onClick={() => setMoney("topUp")}>Top up</Btn>
              <Btn className="btn-staff-ghost" onClick={() => setMoney("adjust")}>Fix balance</Btn>
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <input aria-label={money === "topUp" ? "Amount received" : "Amount, negative to remove"} autoFocus className="input" inputMode={money === "topUp" ? "decimal" : "text"} placeholder={money === "topUp" ? "€ amount received" : "€ amount (use − to remove)"} value={amount} onChange={(e) => setAmount(e.target.value)} />
              {money === "adjust" && <input aria-label="Note" className="input" placeholder="What's it for?" value={note} onChange={(e) => setNote(e.target.value)} />}
              <div className="grid grid-cols-2 gap-2">
                <Btn className="btn-staff-ghost" onClick={closeMoney}>Cancel</Btn>
                <Btn
                  className="btn-staff"
                  disabled={money === "topUp" ? !(cents > 0) : !cents || !note.trim()}
                  onClick={() => quiet((money === "topUp" ? run("topUp", { userId: user.id, amountCents: cents }, "Credited") : run("adjust", { userId: user.id, amountCents: cents, note }, "Balance fixed")).then(closeMoney))}
                >
                  {money === "topUp" ? `Credit ${cents > 0 ? euro(cents) : ""}` : "Save"}
                </Btn>
              </div>
            </div>
          )}
          <label>
            <span className="label">LINKED RACER</span>
            <select className="input mt-1 py-2" value={user.listId ?? ""} onChange={(e) => (e.target.value && !user.isRacer ? setOverride(e.target.value) : link(e.target.value || null))}>
              <option value="">Not linked to a racer</option>
              {data.racerList.map((e) => (
                <option key={e.id} value={e.id} disabled={!!e.linkedUserId && e.linkedUserId !== user.id}>
                  {e.name}{e.linkedUserId && e.linkedUserId !== user.id ? ` (linked to ${e.linkedTo})` : ""}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      {racer && !user && <p className="text-muted">No account linked{racer.pendingClaims ? `, ${racer.pendingClaims} waiting for approval` : ""}.</p>}
      {user && (user.email || user.revolutHandle) && <p className="break-words text-xs text-muted">{[user.email, user.revolutHandle && `Revolut ${user.revolutHandle}`].filter(Boolean).join(" · ")}</p>}
      {racer && !racer.raced && !user && <Btn className="self-start text-pink underline" onClick={() => setRemoving(true)}>Delete this racer</Btn>}
      <Confirm
        open={!!role}
        title={role === "ADMIN" ? `Make ${name} an admin?` : role === "MARSHAL" ? `Make ${name} a marshal?` : `Make ${name} a regular?`}
        body={role === "ADMIN" ? "They'll be able to do everything you can, money included." : role === "MARSHAL" ? "They can approve results, unlock heats and swap races. No admin panel, no money." : "They lose their marshal or admin buttons."}
        confirmLabel="Yes"
        onClose={() => setRole(null)}
        onConfirm={async () => { await saveRole(role!); setRole(null); }}
      />
      <Confirm
        open={!!override}
        title={`Put ${user?.name} in the race?`}
        body={`${user?.name} said they're only betting. Linking them to ${data.racerList.find((r) => r.id === override)?.name} overrides that: they will race.`}
        confirmLabel="Yes, they're racing"
        onClose={() => setOverride(null)}
        onConfirm={async () => { await link(override); setOverride(null); }}
      />
      <Confirm open={removing} title={`Delete ${name}?`} body="They come off the racer list. You can add them again later." confirmLabel="Delete" onClose={() => setRemoving(false)} onConfirm={() => quiet(run("deleteRacerEntry", { id: racer!.id }, `${name} deleted`).then(() => setRemoving(false)))} />
    </div>
  );
}

const UndoIq = ({ racer }: { racer: Racer }) => (
  <Btn className="text-xs text-muted underline" onClick={() => quiet(run("setKartIq", { id: racer.id, kartIq: null }, `${racer.name}'s Kart IQ is back to past results`))}>Undo</Btn>
);

/** Add someone who hasn't signed up. A past racer's name puts them back in the draw. */
export function AddRacer() {
  const [name, setName] = useState("");
  return (
    <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
      <input aria-label="New racer name" className="input h-11 min-w-0 flex-1 py-1" placeholder="Add a racer by name" value={name} onChange={(e) => setName(e.target.value)} />
      <Btn className="btn-staff" disabled={!name.trim()} onClick={() => quiet(run("addRacer", { name }, `${name.trim()} is in the draw`).then(() => setName("")))}>Add</Btn>
    </form>
  );
}

/** Racers and bettors in one list, by name. */
export function people(data: Admin): (Someone & { id: string; name: string })[] {
  const linked = new Set(data.users.map((u) => u.listId).filter(Boolean));
  return [
    ...data.users.map((user) => {
      const racer = data.racerList.find((r) => r.id === user.listId);
      return { id: user.id, name: racer?.name ?? user.name, user, racer };
    }),
    ...data.racerList.filter((r) => !linked.has(r.id)).map((racer) => ({ id: racer.id, name: racer.name, racer })),
  ].sort((a, b) => a.name.localeCompare(b.name));
}

export function People({ data }: { data: Admin }) {
  const [q, setQ] = useState("");
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<string[]>([]); // several at once: closing another above would move the one you tapped
  const everyone = people(data);
  const find = q.trim().toLowerCase();
  // Searching looks through everyone, past racers too.
  const rows = everyone.filter((p) => (find ? `${p.name} ${p.user?.name ?? ""} ${p.user?.chosenName ?? ""}`.toLowerCase().includes(find) : all || p.user || p.racer?.racing));
  return (
    <>
      <Card title={`People (${rows.length}) · ${data.racerList.filter((r) => r.racing).length} in the draw`}>
        <input aria-label="Search" className="input mb-2" placeholder="Search everyone" value={q} onChange={(e) => setQ(e.target.value)} />
        <Pill on={all} onClick={() => setAll(!all)}>Show past racers</Pill>
        <div className="mt-2 grid grid-cols-[minmax(0,1fr)_64px_56px] gap-2 border-b border-line py-2 text-[10px] font-extrabold tracking-[0.08em] text-muted">
          <span>TAP A NAME FOR MORE</span><span className="text-right">BALANCE</span><span className="text-center">KART IQ</span>
        </div>
        {rows.length === 0 && <div className="pt-3"><Empty>Nobody by that name.</Empty></div>}
        {rows.map((p) => (
          <div key={p.id} className="border-b border-line py-1.5">
            <div className="grid grid-cols-[minmax(0,1fr)_64px_56px] items-center gap-2">
              <button type="button" aria-expanded={open.includes(p.id)} onClick={() => setOpen(open.includes(p.id) ? open.filter((x) => x !== p.id) : [...open, p.id])} className="flex min-h-10 min-w-0 items-center gap-2 text-left">
                <Avatar user={{ id: p.id, name: p.name, photo: null }} size={26} />
                <span className="min-w-0">
                  <b className="block truncate text-sm">{p.name}</b>
                  <span className="block truncate text-[11px] text-muted">
                    {[
                      p.user?.chosenName && `shows as ${p.user.chosenName}`,
                      p.user && p.user.name !== p.name && `account: ${p.user.name}`,
                      p.user?.role === "ADMIN" ? "admin" : p.user?.role === "MARSHAL" ? "marshal" : null,
                      p.user?.status === "PENDING" ? "waiting for approval" : p.user?.status === "REJECTED" ? "rejected" : null,
                      p.racer?.racing ? "in the draw" : p.racer ? "not in the draw" : "betting only",
                      p.racer && !p.user && "no account",
                    ].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </button>
              <span className={`text-right text-sm ${p.user && p.user.balanceCents < 0 ? "text-pink" : "text-muted"}`}>{p.user ? euro(p.user.balanceCents) : ""}</span>
              {p.racer?.raced ? <KartIqBox racer={p.racer} /> : p.racer ? <span className="text-center text-xs font-bold text-orange">NEW</span> : <span />}
            </div>
            {open.includes(p.id) && (
              <div className="my-2 rounded-xl border-2 border-violet p-3">
                <PersonControls person={p} data={data} showIq={false} />
                <Link href={p.racer ? `/racer/${p.racer.id}` : `/u/${p.user!.id}`} className="mt-3 block text-sm font-bold text-cyan">See their profile ›</Link>
              </div>
            )}
          </div>
        ))}
      </Card>
      <Card title="Add a racer"><AddRacer /></Card>
    </>
  );
}
