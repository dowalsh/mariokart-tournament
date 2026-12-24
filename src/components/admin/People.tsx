"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, toCents, type Admin } from "@/components/Staff";
import { toast } from "@/components/Toast";
import { Avatar, Confirm, Empty, Pill } from "@/components/ui";
import { euro } from "@/lib/format";
import { MAX_KART_IQ } from "@/lib/kartIq";
import { Card, FoldCard } from "./Card";

type Racer = Admin["racerList"][number];
type Account = Admin["users"][number];
/** Someone with an account, a racer, or both. */
export type Someone = { racer?: Racer; user?: Account };

/** Type a number to set it, and it saves when you leave the box. Gold means an admin set it. */
function KartIqBox({ racer: e }: { racer: Racer }) {
  const saved = String(e.kartIq);
  const [iq, setIq] = useState<string | null>(null); // null = not being edited
  async function save(value: number | null) {
    const r = await run<{ repriced: number[]; kept: number[] }>("setKartIq", { id: e.id, kartIq: value });
    const heats = (ns: number[]) => `Heat ${ns.join(", ")}`;
    toast.ok(
      [
        `${e.name}'s Kart IQ saved.`,
        r?.repriced.length && `New odds in ${heats(r.repriced)}.`,
        r?.kept.length && `${heats(r.kept)} already has bets, so the odds stay.`,
      ].filter(Boolean).join(" "),
    );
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
  const approved = user?.status === "APPROVED";
  const cents = toCents(amount);
  const name = racer?.name ?? user?.name ?? "";
  const closeMoney = () => { setMoney(null); setAmount(""); setNote(""); };
  const saveRole = (r: Account["role"]) => quiet(run("setRole", { userId: user!.id, role: r }, `${user!.name} is now ${r === "USER" ? "a regular" : r === "MARSHAL" ? "a marshal" : "an admin"}`));
  return (
    <div className="flex flex-col gap-3 text-sm">
      {user?.status === "PENDING" && <p>Waiting for approval. <Link href="/admin" className="font-bold text-violet underline">Approve them in Admin</Link></p>}
      {user?.status === "REJECTED" && <p className="font-bold text-pink">Sign-up rejected.</p>}
      {racer && showIq && (
        <Row label="KART IQ">
          <span className="flex items-center gap-3">
            {racer.kartIqSet && <UndoIq racer={racer} />}
            <KartIqBox racer={racer} />
          </span>
        </Row>
      )}
      {racer && !showIq && racer.kartIqSet && <Row label="KART IQ SET BY HAND"><UndoIq racer={racer} /></Row>}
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
            <select className="input mt-1 py-2" value={user.listId ?? ""} onChange={(e) => quiet(run("matchRacer", { userId: user.id, entryId: e.target.value || null }, e.target.value ? "Linked" : "Unlinked"))}>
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
      <Confirm open={removing} title={`Delete ${name}?`} body="They come off the racer list. You can add them again later." confirmLabel="Delete" onClose={() => setRemoving(false)} onConfirm={() => quiet(run("deleteRacerEntry", { id: racer!.id }, `${name} deleted`).then(() => setRemoving(false)))} />
    </div>
  );
}

const UndoIq = ({ racer }: { racer: Racer }) => (
  <Btn className="text-xs text-muted underline" onClick={() => quiet(run("setKartIq", { id: racer.id, kartIq: null }, `${racer.name}'s Kart IQ is back to ${racer.raced ? "past results" : "new"}`))}>{racer.raced ? "Undo" : "Back to new"}</Btn>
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
  const [open, setOpen] = useState<string | null>(null);
  const everyone = people(data);
  const find = q.trim().toLowerCase();
  // Searching looks through everyone, past racers too.
  const rows = everyone.filter((p) => (find ? `${p.name} ${p.user?.name ?? ""}`.toLowerCase().includes(find) : all || p.user || p.racer?.racing));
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
              <button type="button" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? null : p.id)} className="flex min-h-10 min-w-0 items-center gap-2 text-left">
                <Avatar user={{ id: p.id, name: p.name, photo: null }} size={26} />
                <span className="min-w-0">
                  <b className="block truncate text-sm">{p.name}</b>
                  <span className="block truncate text-[11px] text-muted">
                    {[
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
              {p.racer ? <KartIqBox racer={p.racer} /> : <span />}
            </div>
            {open === p.id && (
              <div className="my-2 rounded-xl border-2 border-violet p-3">
                <PersonControls person={p} data={data} showIq={false} />
                <Link href={p.racer ? `/racer/${p.racer.id}` : `/u/${p.user!.id}`} className="mt-3 block text-sm font-bold text-cyan">See their profile ›</Link>
              </div>
            )}
          </div>
        ))}
      </Card>
      <Card title="Add a racer"><AddRacer /></Card>
      <PastResults />
    </>
  );
}

type PastCheck = { years: number[]; matched: number; added: string[]; similar: { name: string; listed: string[] }[] };

/** Past tournaments: check first, then load. Kart IQ and badges follow from them. */
export function PastResults() {
  const [csv, setCsv] = useState("");
  const [found, setFound] = useState<PastCheck | null>(null);
  const edit = (v: string) => { setCsv(v); setFound(null); };
  return (
    <FoldCard title="Upload past results">
      <textarea
        aria-label="Past results CSV"
        className="input mb-2 h-40 font-mono text-xs"
        placeholder={"name,2024,2025\nTotal racers,~30,32\nNiamh,1,4\nPeter,,2"}
        value={csv}
        onChange={(e) => edit(e.target.value)}
      />
      <div className="flex gap-2">
        <label className="btn-staff-ghost cursor-pointer">
          Choose file
          <input type="file" accept=".csv,text/csv" className="hidden" onChange={async (e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) edit(await f.text()); }} />
        </label>
        <Btn className="btn-staff" disabled={!csv.trim()} onClick={() => quiet(run<PastCheck>("pastResults", { csv, check: true }).then((r) => setFound(r ?? null)))}>Check</Btn>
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
            className="btn-staff mt-3 w-full"
            onClick={() => quiet(run<PastCheck>("pastResults", { csv, check: false }, "Past results loaded").then((r) => r && edit("")))}
          >
            Load past results
          </Btn>
        </div>
      )}
      <p className="mt-2 text-xs text-muted">Leave a year blank if they missed it. Put ~ before a total that&apos;s a guess. Loading replaces those years. A Kart IQ you set yourself stays.</p>
    </FoldCard>
  );
}
