"use client";
import Link from "next/link";
import { useState } from "react";
import { Card, FoldCard } from "@/components/admin/Card";
import { People } from "@/components/admin/People";
import { CustomRace, NowRacing, QueueEditor } from "@/components/admin/Races";
import { NextRound, Risk } from "@/components/admin/Rounds";
import { SuddenDeathRound } from "@/components/admin/SuddenDeath";
import { ToDo, todoCount } from "@/components/admin/ToDo";
import { Btn, Loading } from "@/components/Btn";
import { TestBanner } from "@/components/TestBanner";
import { quiet, run, toCents, useAdminData, type Admin } from "@/components/Staff";
import { Confirm, Sheet, StateBadge } from "@/components/ui";
import { useBoard, useMe } from "@/lib/client";
import { euro, LINE_LABEL, timeIE } from "@/lib/format";
import { beforeNight, PHASE, TRACK_MAX } from "@/lib/phase";
import type { PublicState } from "@/lib/state";
import { WII_NAME_MAX } from "@/lib/wii";

// Most admin controls sit where they're used (profiles, heats, bets, the bracket). This panel is
// what's waiting on you, plus the same controls in one place. See components/Staff.tsx.
const TABS = ["To do", "Races", "People", "Night"] as const;
type Tab = (typeof TABS)[number];
const toLocalInput = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function AdminPage() {
  const { data: me } = useMe();
  const { data, error } = useAdminData();
  const { data: board } = useBoard();
  const [tab, setTab] = useState<Tab>("To do");
  if (me && me.me?.user.role !== "ADMIN")
    return <p className="p-6 text-muted">Admins only. <Link className="text-cyan underline" href="/">Back</Link></p>;
  if (error) return <p className="p-6 text-pink">Couldn&apos;t load the admin panel.</p>;
  if (!data || !board) return <Loading />;
  const todo = todoCount(data, board);
  return (
    <div className="mx-auto max-w-3xl pb-20">
      <div className="h-[14px] bg-violet" />
      <TestBanner />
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
      <nav className="grid grid-cols-4 gap-1 p-2">
        {TABS.map((t) => (
          <Btn
            key={t}
            onClick={() => setTab(t)}
            className={`rounded-lg px-1 py-2.5 text-sm font-extrabold ${tab === t ? "bg-violet text-bg" : "bg-card text-muted"}`}
          >
            {t}
            {t === "To do" && todo > 0 ? <span className="ml-1 rounded bg-pink px-1.5 text-bg">{todo}</span> : null}
          </Btn>
        ))}
      </nav>
      <div className="p-3">
        {tab === "To do" && <ToDo data={data} board={board} />}
        {tab === "Races" && <RacesTab data={data} board={board} />}
        {tab === "People" && <People data={data} />}
        {tab === "Night" && <NightTab data={data} board={board} />}
      </div>
    </div>
  );
}

// ---------- Races ----------
function RacesTab({ data, board }: { data: Admin; board: PublicState }) {
  const published = data.rounds.filter((r) => r.status === "PUBLISHED");
  const name = (id: string) => data.racerList.find((r) => r.id === id)?.name ?? "?";
  return (
    <>
      <SuddenDeathRound data={data} board={board} />
      <NextRound data={data} />
      <Card title="Now racing"><NowRacing board={board} /></Card>
      <Card title={`Up next (${board.upNext.length})`}><QueueEditor board={board} /></Card>
      <FoldCard title="Custom race (tie-breaker, knockout, anything)"><CustomRace data={data} names={board.event.wiiNames} /></FoldCard>
      {published.map((r) => (
        <FoldCard key={r.id} title={`${r.label} heats`}>
          {r.heats.map((h) => (
            <Link key={h.id} href={`/?heat=${h.id}`} className="mb-2 block rounded-xl bg-bg p-3 text-sm">
              <span className="flex items-center justify-between"><span className="font-display text-gold">HEAT {h.number}</span><StateBadge state={h.state} /></span>
              <span className="text-muted">{h.racerIds.map(name).join(", ")}</span>
            </Link>
          ))}
        </FoldCard>
      ))}
      <Risk data={data} />
    </>
  );
}

// ---------- Night ----------
function NightTab({ data, board }: { data: Admin; board: PublicState }) {
  const [confirm, setConfirm] = useState(false);
  const [start, setStart] = useState(false);
  const over = data.event.status === "NIGHT_OVER";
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
              Anyone can log times, and racers without one see a big banner. Sudden death and its betting run now too. You can draft
              and publish Round 1 so the odds show, but the bracket and its betting stay off until you start the night.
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
          <p className="text-go">The night is over. Everyone can cash out from the Me tab.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-muted">Ends betting for good. Everything stays viewable, and everyone gets a Cash out button.</p>
            <Btn className="btn-pink" onClick={() => setConfirm(true)}>Night over</Btn>
          </>
        )}
      </Card>
      <TestRun data={data} />
      <Emergency data={data} />
      <SettingsTab data={data} />
      <TimelineTab data={data} board={board} />
      <FoldCard title={`Messages (${data.messages.length})`}>
        {data.messages.length === 0 && <p className="text-sm text-muted">None yet.</p>}
        {data.messages.map((s) => (
          <div key={s.id} className="flex items-center justify-between border-b border-line py-1.5 text-sm">
            <span><b>{s.name}:</b> {s.text}</span>
            <Btn className="text-xs text-pink underline" onClick={() => quiet(run("deleteMessage", { betId: s.id }, "Removed"))}>Delete</Btn>
          </div>
        ))}
      </FoldCard>
      <MoneyChecks data={data} />
      <ResetCard data={data} charityCents={board.event.charityCents} />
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
              <Btn className="btn-staff-ghost mt-3 w-full" onClick={() => quiet(run("refundAll", {}, "Open bets refunded"))}>Refund all open bets</Btn>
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

/** Try the whole night out before the racers have signed up. */
function TestRun({ data }: { data: Admin }) {
  const [end, setEnd] = useState(false);
  const [n, setN] = useState("");
  const pretend = data.racerList.filter((r) => r.pretend).length;
  const inDraw = data.racerList.filter((r) => r.racing).length;
  if (!data.event.testFrom) {
    if (!beforeNight(data.event.status)) return null;
    return (
      <Card title="Test run">
        <p className="mb-3 text-sm text-muted">
          Fills the draw with past racers who haven&apos;t signed up, named &quot;T: Name&quot;, each with a made-up time. The {inDraw} already in
          the draw count towards your number. Any draft round is thrown away. Everyone sees the test until you end it.
        </p>
        <form className="flex gap-2" onSubmit={(e) => e.preventDefault()}>
          <input aria-label="Number of racers" className="input h-11 min-w-0 flex-1 py-1" inputMode="numeric" placeholder="Number of racers, e.g. 36" value={n} onChange={(e) => setN(e.target.value)} />
          <Btn className="btn-staff" disabled={!/^\d+$/.test(n.trim())} onClick={() => quiet(run("startTest", { racers: Number(n) }, "Test run started").then(() => setN("")))}>Start test</Btn>
        </form>
      </Card>
    );
  }
  return (
    <>
      <Card title="Test run is on">
        <p className="mb-3 text-sm text-muted">{inDraw} in the draw, {pretend} of them pretend.</p>
        <Btn className="btn-pink" onClick={() => setEnd(true)}>End test</Btn>
      </Card>
      <Confirm
        open={end}
        title="End the test?"
        body={`Deletes every race, bet, time, cash-out and comment from the test, and puts bet money back. Goes back to ${PHASE[data.event.testFrom].toLowerCase()}. Sign-ups, top-ups and photos stay.`}
        confirmLabel="End test"
        onClose={() => setEnd(false)}
        onConfirm={() => quiet(run("endTest", {}, "Test cleared").then(() => setEnd(false)))}
      />
    </>
  );
}

function Emergency({ data }: { data: Admin }) {
  const [freeze, setFreeze] = useState(false);
  const [refund, setRefund] = useState(false);
  return (
    <>
      <Card title="Emergency">
        <div className="grid grid-cols-2 gap-2">
          <Btn className="btn-pink" onClick={() => setFreeze(true)}>Freeze betting</Btn>
          <Btn className="btn-staff-ghost" onClick={() => setRefund(true)}>Refund bets ({data.openBetCount})</Btn>
        </div>
      </Card>
      <Confirm open={freeze} title="Freeze all betting?" body="Locks every open heat at once." confirmLabel="Freeze" onClose={() => setFreeze(false)} onConfirm={() => quiet(run("freezeAll", {}, "All heats locked").then(() => setFreeze(false)))} />
      <Confirm open={refund} title="Refund all open bets?" body={`Refunds ${data.openBetCount} unsettled bets in full, fee included.`} confirmLabel="Refund all" onClose={() => setRefund(false)} onConfirm={() => quiet(run("refundAll", {}, "Refunded").then(() => setRefund(false)))} />
    </>
  );
}

/** The charity total's own correction (people's are on their profile), the ledger check and who's been paid. */
function MoneyChecks({ data }: { data: Admin }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const inv = data.invariants;
  const paid = data.cashOuts.filter((c) => c.paidAt);
  return (
    <FoldCard title="Money checks">
      <h3 className="label mb-2">LEDGER CHECK</h3>
        <dl className="grid grid-cols-2 gap-y-1 text-sm">
          <dt className="text-muted">Money in (sign-ups, top-ups, adjustments)</dt><dd className="text-right">{euro(inv.moneyIn)}</dd>
          <dt className="text-muted">All balances</dt><dd className="text-right">{euro(inv.balances)}</dd>
          <dt className="text-muted">Charity total</dt><dd className="text-right">{euro(inv.charity)}</dd>
          <dt className="text-muted">Paid out</dt><dd className="text-right">{euro(inv.paidOut)}</dd>
          <dt className="text-muted">Held in open markets</dt><dd className="text-right">{euro(inv.held)}</dd>
          <dt className="font-bold">Balanced</dt><dd className={`text-right font-bold ${inv.balanced && inv.ledgerMatchesBalances ? "text-go" : "text-pink"}`}>{inv.balanced && inv.ledgerMatchesBalances ? "Yes" : "NO"}</dd>
        </dl>
      <h3 className="label mb-2 mt-5">FIX THE CHARITY TOTAL</h3>
      <div className="flex flex-col gap-2">
        <input aria-label="Amount, negative to remove" className="input" placeholder="€ amount (use − to remove)" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <input aria-label="Note" className="input" placeholder="What's it for?" value={note} onChange={(e) => setNote(e.target.value)} />
        <Btn className="btn-staff" disabled={!note.trim() || !toCents(amount)} onClick={() => quiet(run("adjust", { userId: null, amountCents: toCents(amount), note }, "Charity total fixed").then(() => { setAmount(""); setNote(""); }))}>Save</Btn>
      </div>
      {paid.length > 0 && <h3 className="label mb-2 mt-5">PAID OUT</h3>}
      {paid.map((c) => <p key={c.id} className="flex justify-between py-1 text-sm"><span><b>{c.name}</b> · donated {euro(c.donateCents)}</span><span className="text-go">{euro(c.payoutCents)}</span></p>)}
    </FoldCard>
  );
}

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
      case "cancel_round": return `${p.label} cancelled: ${p.refunded} bets refunded${p.raced ? `, ${p.raced} results thrown away` : ""}`;
      case "topup": return `Top-up ${euro(p.amountCents)} to ${name(p.userId)}`;
      case "adjustment": return `Adjustment ${euro(p.amountCents)} to ${p.userId ? name(p.userId) : "charity"}: ${p.note}`;
      case "approve_signup": case "reject_signup": case "set_role": case "match_racer": case "set_racer": case "paid":
        return `${t.type.replace(/_/g, " ")}: ${name(p.userId)}${p.role ? ` → ${p.role}` : ""}${p.amountCents != null ? ` ${euro(p.amountCents)}` : ""}`;
      case "set_kart_iq": return `Kart IQ for ${p.name}: ${p.kartIq ?? "back to past results"}`;
      default: return `${t.type.replace(/_/g, " ")} ${Object.keys(p).length ? JSON.stringify(p) : ""}`;
    }
  };
  return (
    <FoldCard title="History">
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
    </FoldCard>
  );
}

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
    <FoldCard title="Settings">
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
          className="btn-staff"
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
    </FoldCard>
  );
}

/** Wipes the night. Typing the word is the guard: a stray tap can't get past it. */
function ResetCard({ data, charityCents }: { data: Admin; charityCents: number }) {
  const [open, setOpen] = useState(false);
  const [word, setWord] = useState("");
  const owed = data.users.reduce((s, u) => s + Math.max(0, u.balanceCents), 0);
  const close = () => { setOpen(false); setWord(""); };
  return (
    <FoldCard title="Reset">
      <p className="mb-3 text-sm text-muted">
        Start again from scratch: balances go to €0, everyone needs approving again, and every race, result and bet is deleted.
        Racer names stay.
      </p>
      <Btn className="btn border-2 border-pink text-pink" onClick={() => setOpen(true)}>RESET</Btn>
      <Sheet open={open} onClose={close} title="Reset everything?" back={false}>
        <div className="mb-4 space-y-3 text-sm text-muted">
          <p><b className="text-pink">This can&apos;t be undone.</b></p>
          <p>
            <b className="text-ink">Deleted:</b> all bets and their messages, time trials, rounds, races, results, top-ups, payouts, comments and history. That includes{" "}
            {euro(owed)} in balances and the {euro(charityCents)} raised.
          </p>
          <p><b className="text-ink">Unapproved:</b> everyone, admins too. You can still open this panel to approve yourself and the others.</p>
          <p><b className="text-ink">Kept:</b> racers, Kart IQ, past results, accounts, roles, photos and settings.</p>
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
          <Btn className="btn-staff-ghost" onClick={close}>Cancel</Btn>
          <Btn
            className="btn-pink disabled:opacity-40"
            disabled={word.trim().toUpperCase() !== "RESET"}
            onClick={() => quiet(run("resetNight", { confirm: word }, "Reset done. Approve yourself in To do.").then(close))}
          >
            Reset
          </Btn>
        </div>
      </Sheet>
    </FoldCard>
  );
}
