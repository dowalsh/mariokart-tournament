"use client";
import Link from "next/link";
import { useState } from "react";
import { BetList } from "@/components/BetList";
import { Btn, LinkBtn, Loading, usePending } from "@/components/Btn";
import { PhotoCapture } from "@/components/PhotoCapture";
import { Shell } from "@/components/Shell";
import { SignOut } from "@/components/SignOut";
import { toast } from "@/components/Toast";
import { Avatar, Sheet } from "@/components/ui";
import { act, ApiError, useBoard, useMe } from "@/lib/client";
import { euro, timeIE } from "@/lib/format";

const LEDGER_LABEL: Record<string, string> = {
  SIGNUP_BALANCE: "Sign-up credit", TOPUP: "Top-up", BET_STAKE: "Bet", PAYOUT: "Winnings", REFUND_STAKE: "Refund",
  REFUND_FEE: "Fee refund", RESETTLE_REVERSAL: "Result corrected", ADJUSTMENT: "Adjustment", DONATION: "Donation", PAID_OUT: "Paid out",
};

const err = (e: unknown) => toast.err(e instanceof ApiError ? e.message : "Something went wrong.");

export default function MePage() {
  const { data } = useMe();
  const { data: board } = useBoard();
  const [topUp, setTopUp] = useState("");
  const [sendingTopUp, sendTopUp] = usePending();
  const [sendingShout, sendShout] = usePending();
  const [shout, setShout] = useState("");
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [cashOpen, setCashOpen] = useState(false);
  const [donate, setDonate] = useState(0);
  const [revolut, setRevolut] = useState("");

  if (!data) return <Shell><Loading /></Shell>;
  const me = data.me;
  if (!me)
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 p-8 text-center">
          <h1 className="hud-title text-3xl">MY BETS</h1>
          <p className="text-muted">Join to bet. Everything else is open to watch.</p>
          <LinkBtn href="/join" className="btn-gold">Join!</LinkBtn>
        </div>
      </Shell>
    );
  const u = me.user;
  const open = me.bets.filter((b) => b.status === "OPEN");
  const settled = me.bets.filter((b) => b.status !== "OPEN");
  const nightOver = board?.event.status === "NIGHT_OVER";

  return (
    <Shell>
      <div className="flex items-center gap-3 p-4">
        <Btn onClick={() => setPhotoOpen(true)} aria-label="Change photo"><Avatar user={u} size={64} /></Btn>
        <div className="flex-1">
          <h1 className="hud-title text-3xl">{u.name.toUpperCase()}</h1>
          <p className="text-sm text-muted">
            {u.role !== "USER" && <b className="text-cyan">{u.role} · </b>}
            {u.racerId ? `Racing as ${u.listName}` : u.isRacer ? "Racer (waiting to be linked)" : "Bettor"}
          </p>
        </div>
        <SignOut />
      </div>

      <div className="mx-4 mb-4 rounded-2xl bg-card p-4">
        <div className="label">BALANCE</div>
        <div className={`font-display text-4xl ${u.balanceCents < 0 ? "text-pink" : ""}`}>{euro(u.balanceCents)}</div>
        {!me.canBet.ok && <p className="mt-1 text-sm font-bold text-orange">{me.canBet.reason}</p>}
        {nightOver && !me.cashOut && u.balanceCents > 0 && (
          <Btn className="btn-gold mt-3 w-full" onClick={() => { setDonate(0); setRevolut(u.revolutHandle ?? ""); setCashOpen(true); }}>Cash out</Btn>
        )}
        {me.cashOut && (
          <p className="mt-2 text-sm text-muted">
            You donated <b className="text-go">{euro(me.cashOut.donateCents)}</b>.{" "}
            {me.cashOut.paidAt ? "Paid out. Thanks!" : `${euro(me.cashOut.payoutCents)} is on the admin's payout list.`}
          </p>
        )}
      </div>

      {u.status === "APPROVED" && !nightOver && (
        <div className="mx-4 mb-4 rounded-2xl bg-card p-4">
          <div className="label mb-2">TOP UP</div>
          <p className="mb-2 text-sm text-muted">
            Pay the admin by cash or <a className="text-cyan underline" href={board?.event.revolutUrl} target="_blank" rel="noreferrer">Revolut</a> (ref {u.paymentRef}), then tell them here.
          </p>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const cents = Math.round(parseFloat(topUp) * 100);
              sendTopUp(async () => {
                try { await act("requestTopUp", { amountCents: cents }); setTopUp(""); toast.ok("Sent to the admins"); } catch (x) { err(x); }
              });
            }}
          >
            <label className="sr-only" htmlFor="topup">Amount in euro</label>
            <input id="topup" className="input" inputMode="decimal" placeholder="€ amount" value={topUp} onChange={(e) => setTopUp(e.target.value)} />
            <Btn className="btn-gold shrink-0" busy={sendingTopUp} disabled={!(parseFloat(topUp) > 0)}>I&apos;ve paid</Btn>
          </form>
          {me.pendingTopUps.map((t) => (
            <p key={t.id} className="mt-2 text-xs text-muted">Waiting: {euro(t.amountCents)} at {timeIE(t.at)}</p>
          ))}
        </div>
      )}

      {u.status === "APPROVED" && (
        <div className="mx-4 mb-4 rounded-2xl bg-card p-4">
          <div className="label mb-2">SHOUT-OUT ON THE TV</div>
          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              sendShout(async () => {
                try { await act("shout", { text: shout }); setShout(""); toast.ok("📣 On the TV ticker"); } catch (x) { err(x); }
              });
            }}
          >
            <label className="sr-only" htmlFor="shout">Shout-out</label>
            <input id="shout" className="input" maxLength={80} placeholder="Up to 80 characters" value={shout} onChange={(e) => setShout(e.target.value)} />
            <Btn className="btn-pink shrink-0" busy={sendingShout} disabled={!shout.trim()}>Send</Btn>
          </form>
        </div>
      )}

      <section className="px-4 pb-4"><div className="label mb-2">OPEN BETS</div><BetList bets={open} board={board} empty="No open bets. Pick a racer on Racing." /></section>
      <section className="px-4 pb-4"><div className="label mb-2">SETTLED</div><BetList bets={settled} board={board} empty="Nothing settled yet." /></section>
      <section className="px-4">
        <div className="label mb-2">BALANCE HISTORY</div>
        <ul className="flex flex-col gap-1 text-sm">
          {me.ledger.map((l) => (
            <li key={l.id} className="flex justify-between border-b border-line py-1">
              <span className="text-muted">{timeIE(l.at)} · {LEDGER_LABEL[l.type] ?? l.type}{l.note ? ` · ${l.note}` : ""}</span>
              <span className={l.amountCents >= 0 ? "text-go" : "text-orange"}>{euro(l.amountCents, { sign: true })}</span>
            </li>
          ))}
        </ul>
      </section>

      <Sheet open={photoOpen} onClose={() => setPhotoOpen(false)} title="Your photo">
        <PhotoCapture value={photo ?? u.photo} onChange={setPhoto} />
        <Btn
          className="btn-gold mt-4 w-full"
          onClick={async () => {
            try { await act("photo", { photoData: photo }); setPhotoOpen(false); toast.ok("Photo saved"); } catch (x) { err(x); }
          }}
        >
          Save
        </Btn>
      </Sheet>

      <Sheet open={cashOpen} onClose={() => setCashOpen(false)} title="Cash out">
        <p className="mb-3 text-muted">How much of your {euro(u.balanceCents)} would you like to donate to the charity?</p>
        <div className="mb-3 grid grid-cols-3 gap-2">
          {[["None", 0], ["Half", Math.floor(u.balanceCents / 2)], ["All", u.balanceCents]].map(([l, v]) => (
            <Btn key={l as string} className={donate === v ? "btn-gold" : "btn-ghost"} onClick={() => setDonate(v as number)}>{l}</Btn>
          ))}
        </div>
        <label className="label" htmlFor="donate">DONATE {euro(donate)}</label>
        <input id="donate" type="range" min={0} max={u.balanceCents} step={10} value={donate} onChange={(e) => setDonate(Number(e.target.value))} className="mb-4 w-full accent-[#FFD23D]" />
        <p className="mb-3 text-sm">You get <b className="font-display text-go">{euro(u.balanceCents - donate)}</b> back on Revolut.</p>
        {donate < u.balanceCents && (
          <>
            <label className="label" htmlFor="revolut">YOUR REVOLUT HANDLE</label>
            <input
              id="revolut"
              className="input mb-4"
              placeholder="@yourname"
              autoCapitalize="none"
              autoCorrect="off"
              value={revolut}
              onChange={(e) => setRevolut(e.target.value)}
            />
          </>
        )}
        <Btn
          className="btn-gold w-full"
          disabled={donate < u.balanceCents && revolut.trim().replace(/^@/, "").length < 3}
          onClick={async () => {
            try { await act("cashOut", { donateCents: donate, revolut }); setCashOpen(false); toast.ok(donate ? "Thank you! 💛" : "You're on the payout list"); } catch (x) { err(x); }
          }}
        >
          Confirm
        </Btn>
      </Sheet>
    </Shell>
  );
}
