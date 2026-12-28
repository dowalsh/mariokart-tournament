"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn } from "@/components/Btn";
import { quiet, run, toCents, type Admin } from "@/components/Staff";
import { toast } from "@/components/Toast";
import { Confirm, Empty } from "@/components/ui";
import { euro, lineLabel, timeIE } from "@/lib/format";
import { similarRacers } from "@/lib/names";
import type { PublicState } from "@/lib/state";
import { Corrections } from "../Corrections";
import { PastContests } from "../past/PastContests";
import { Card, FoldCard } from "./Card";

/** Time corrections stop mattering once Round 1 is out. */
const openCorrections = (board: PublicState) => (board.timeTrial.open ? board.timeTrial.corrections : []);

/** How many things are waiting on an admin. Also the number on the ADMIN button. */
export const todoCount = (data: Admin, board: PublicState) =>
  data.queue.length + data.topUps.length + data.pastContests.length + openCorrections(board).length + board.heats.filter((h) => h.state === "TENTATIVE").length +
  data.cashOuts.filter((c) => !c.paidAt).length + data.users.filter((u) => u.balanceCents < 0).length;

const askedAsNew = (q: Admin["queue"][number]) => q.isRacer && !q.claimedRacerId;
const NewRacerTag = () => <span className="rounded bg-orange px-1.5 py-0.5 text-[11px] font-extrabold text-bg">NEW RACER</span>;

/** Everything waiting on an admin. Each kind only shows when there's one. */
export function ToDo({ data, board }: { data: Admin; board: PublicState }) {
  const [ask, setAsk] = useState<Admin["queue"][number] | null>(null);
  const [link, setLink] = useState<string>(""); // racer id, "new", "" (not racing), or "?" (not chosen yet)
  const [marshal, setMarshal] = useState(false);
  // Someone signing up is matched to racers' own names, not a test run's "T: Name".
  const racerList = data.racerList.map((r) => ({ ...r, name: r.realName }));
  const [amounts, setAmounts] = useState<Record<string, string>>({});
  // Someone joining as a new racer may be on the list already under another spelling.
  const lookalikes = (q: Admin["queue"][number]) =>
    askedAsNew(q) ? similarRacers(q.name, racerList.filter((r) => !r.linkedTo)) : [];
  const alike = ask ? lookalikes(ask) : [];
  const alikeLinked = ask && askedAsNew(ask) ? similarRacers(ask.name, racerList.filter((r) => r.linkedTo)) : [];
  // Linking them to a racer they didn't pick themselves renames that racer (engine: approveSignup).
  const target = ask && link !== ask.claimedRacerId ? racerList.find((r) => r.id === link) : undefined;
  const nameTaken = !!ask && racerList.some((r) => r.id !== link && r.name.toLowerCase() === ask.name.toLowerCase());
  const unpaid = data.cashOuts.filter((c) => !c.paidAt);
  const rejected = data.users.filter((u) => u.status === "REJECTED");
  const negative = data.users.filter((u) => u.balanceCents < 0);
  return (
    <>
      {todoCount(data, board) === 0 && <Empty>Nothing waiting on you.</Empty>}
      <Results board={board} />
      {openCorrections(board).length > 0 && <Card title={`Time corrections (${openCorrections(board).length})`}><Corrections board={board} canApprove /></Card>}
      {data.pastContests.length > 0 && <Card title={`Contested past results (${data.pastContests.length})`}><PastContests items={data.pastContests} /></Card>}
      {data.queue.length > 0 && <Card title={`Sign-ups (${data.queue.length})`}>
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
              className="btn-staff h-9 text-sm"
              onClick={() => {
                setLink(!q.isRacer ? "" : q.claimedRacerId ?? (lookalikes(q).length ? "?" : "new"));
                setMarshal(q.role === "MARSHAL");
                setAsk(q);
              }}
            >
              Approve
            </Btn>
            <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => quiet(run("rejectSignup", { userId: q.id }, "Rejected"))}>Reject</Btn>
          </div>
        ))}
      </Card>}
      {data.topUps.length > 0 && <Card title={`Top-up requests (${data.topUps.length})`}>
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
              className="btn-staff h-9 text-sm"
              onClick={() =>
                quiet(run("topUp", { userId: t.userId, requestId: t.id, amountCents: toCents(amounts[t.id] ?? String(t.amountCents / 100)) }, "Credited"))
              }
            >
              Credit
            </Btn>
            <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => quiet(run("dismissTopUp", { requestId: t.id }))}>Dismiss</Btn>
          </div>
        ))}
      </Card>}
      {unpaid.length > 0 && <Card title={`Cash-outs to pay (${unpaid.length})`}>
        {unpaid.map((c) => (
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
              <Btn className="btn-staff h-9 text-sm" onClick={() => quiet(run("markPaid", { cashOutId: c.id }, "Marked paid"))}>
                Paid {euro(c.payoutCents)}
              </Btn>
          </div>
        ))}
      </Card>}
      {negative.length > 0 && (
        <Card title="Negative balances (can't bet)">
          {negative.map((u) => <p key={u.id} className="flex justify-between py-1 text-sm"><Link className="font-bold underline" href={`/u/${u.id}`}>{u.name}</Link> <span className="text-pink">{euro(u.balanceCents)}</span></p>)}
        </Card>
      )}
      {rejected.length > 0 && <FoldCard title={`Rejected sign-ups (${rejected.length})`}>
        {rejected.map((u) => (
          <div key={u.id} className="mb-2 flex items-center gap-2 rounded-xl bg-bg p-3">
            <div className="min-w-0 flex-1">
              <b className="block truncate">{u.name}</b>
              <span className="block truncate text-xs text-muted">{[u.isRacer ? "Racing" : "Betting only", u.email].filter(Boolean).join(" · ")}</span>
            </div>
            <Btn className="btn-staff h-9 text-sm" onClick={() => quiet(run("undoReject", { userId: u.id }, `${u.name} is back in Sign-ups`))}>Undo</Btn>
          </div>
        ))}
      </FoldCard>}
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
              {racerList.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.linkedTo ? ` (linked to ${r.linkedTo})` : ""}
                </option>
              ))}
            </select>
            {ask && !ask.isRacer && link && (
              <p className="mt-2 rounded-xl border-2 border-orange p-3 text-sm font-bold text-orange">
                {ask.name} said they&apos;re only betting. Linking them to a racer overrides that: they will race.
              </p>
            )}
            {ask && target && !target.linkedTo && target.name !== ask.name && (
              <p className="mt-2 text-sm">
                {nameTaken ? (
                  <>Another racer is already called {ask.name}, so this one stays <b className="text-ink">{target.name}</b>.</>
                ) : (
                  <><b className="text-ink">{target.name}</b> will be renamed <b className="text-ink">{ask.name}</b>. Same racer, so their heats{target.raced ? ", Kart IQ" : ""} and bets stay.</>
                )}
              </p>
            )}
            {ask && ask.role !== "ADMIN" && (
              <label className="mt-3 flex items-center justify-between gap-3 rounded-xl border-2 border-violet p-3">
                <span>
                  <b className="block text-ink">Make them a marshal</b>
                  <span className="text-sm">They can approve results, unlock heats and swap races. No admin panel, no money.</span>
                </span>
                <input type="checkbox" className="h-6 w-6 shrink-0 accent-[#A98BFF]" checked={marshal} onChange={(e) => setMarshal(e.target.checked)} />
              </label>
            )}
          </>
        }
        busy={link === "?"}
        confirmLabel="Yes, approve"
        onClose={() => setAsk(null)}
        onConfirm={async () => {
          if (ask) await quiet(run("approveSignup", { userId: ask.id, racer: link || null, marshal }, `${ask.name} approved${marshal && ask.role !== "ADMIN" ? " as a marshal" : ""}`));
          setAsk(null);
        }}
      />
    </>
  );
}

function Results({ board }: { board: PublicState }) {
  const tentative = board.heats.filter((h) => h.state === "TENTATIVE");
  const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
  return (
    <>
      {tentative.map((h) => {
        const r = h.result!;
        const paid = r.payouts.reduce((s, p) => s + p.payoutCents, 0);
        return (
          <Card key={h.id} title={`${h.label} result`}>
            <ol className="mb-2 text-sm">
              {r.order.map((id, i) => <li key={id}><b className="text-gold">{i + 1}.</b> {name(id)}</li>)}
            </ol>
            <p className="text-xs text-muted">Submitted by <b className="text-ink">{r.submittedBy}</b> at {timeIE(r.submittedAt)}</p>
            <p className="text-xs"><span className="text-go">✓ Looks right: {r.confirms.join(", ") || "nobody yet"}</span> · <span className="text-orange">⚑ Looks wrong: {r.contests.join(", ") || "nobody"}</span></p>
            <p className="mt-2 text-sm">
              Payouts {euro(paid, { total: true })} to {r.payouts.length} bets · house result <b className={r.houseCents >= 0 ? "text-go" : "text-orange"}>{euro(r.houseCents, { total: true })}</b>
            </p>
            <ul className="mt-1 text-xs text-muted">
              {r.payouts.map((p) => <li key={p.betId}>{p.userName}: {lineLabel(p.line as "WIN", h.label)} {p.racerName} → {euro(p.payoutCents)}</li>)}
            </ul>
            <Btn className="btn-staff mt-3 w-full" onClick={() => quiet(run("approveResult", { heatId: h.id }, `${h.label} approved and settled`))}>Approve</Btn>
          </Card>
        );
      })}
    </>
  );
}
