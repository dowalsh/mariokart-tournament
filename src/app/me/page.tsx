"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Btn, LinkBtn, Loading, usePending } from "@/components/Btn";
import { PhotoCapture } from "@/components/PhotoCapture";
import { Experience, RacerStats } from "@/components/RacerProfile";
import { Shell } from "@/components/Shell";
import { SignOut } from "@/components/SignOut";
import { toast } from "@/components/Toast";
import { Avatar, Sheet, FoldArrow } from "@/components/ui";
import { act, ApiError, useBoard, useMe, useRacers } from "@/lib/client";
import { euro, timeIE } from "@/lib/format";
import { CHOSEN_NAME_MAX } from "@/lib/shownName";

const LEDGER_LABEL: Record<string, string> = {
  SIGNUP_BALANCE: "Sign-up credit", TOPUP: "Top-up", BET_STAKE: "Bet", PAYOUT: "Winnings", REFUND_STAKE: "Refund",
  REFUND_FEE: "Fee refund", RESETTLE_REVERSAL: "Result corrected", ADJUSTMENT: "Adjustment", DONATION: "Donation", PAID_OUT: "Paid out",
};

const err = (e: unknown) => toast.err(e instanceof ApiError ? e.message : "Something went wrong.");

export default function MePage() {
  const router = useRouter();
  const { data } = useMe();
  const { data: board } = useBoard();
  const { data: racers } = useRacers();
  const [history, setHistory] = useState(false);
  const [topUp, setTopUp] = useState("");
  const [sendingTopUp, sendTopUp] = usePending();
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const [cashOpen, setCashOpen] = useState(false);
  const [donate, setDonate] = useState(0);
  const [revolut, setRevolut] = useState("");

  const [savingName, startName] = usePending();
  const saveName = (name: string | null) =>
    startName(async () => {
      try { await act("chosenName", { name }); setNameOpen(false); toast.ok("Name saved"); } catch (x) { err(x); }
    });

  if (!data) return <Shell><Loading /></Shell>;
  const me = data.me;
  if (!me)
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 p-8 text-center">
          <h1 className="hud-title text-3xl">ME</h1>
          <p className="text-muted">Join to bet. Everything else is open to watch.</p>
          <LinkBtn href="/join" className="btn-gold">Join!</LinkBtn>
        </div>
      </Shell>
    );
  const u = me.user;
  const racer = racers?.find((r) => r.id === u.racerId);
  const nightOver = board?.event.status === "NIGHT_OVER";

  return (
    <Shell>
      <div className="flex justify-end px-4 pt-3"><SignOut /></div>
      <div className="flex items-center gap-3.5 px-4 pb-6 pt-1">
        <Btn onClick={() => { setPhoto(u.photo); setPhotoOpen(true); }} aria-label="Edit your photo" className="relative shrink-0">
          <Avatar user={u} size={72} />
          <span aria-hidden className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-cyan px-2.5 py-0.5 text-[10px] font-extrabold text-bg">Edit</span>
        </Btn>
        <div className="min-w-0">
          <h1 className="hud-title break-words text-[26px] leading-tight">{u.name.toUpperCase()}</h1>
          <Btn className="mt-1 min-h-8 text-sm font-bold text-cyan underline" onClick={() => { setTyped(u.chosenName ?? ""); setNameOpen(true); }}>Change name</Btn>
          {racer ? <Experience racer={racer} /> : <p className="mt-1.5 text-sm text-muted">{u.isRacer ? "Racer (waiting to be linked)" : "Here for the betting"}</p>}
          {racer && racer.realName !== u.name && <p className="mt-1 text-[13px] text-muted">On the racer list as {racer.realName}</p>}
        </div>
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
        {nightOver && <LinkBtn href="/comments" className="btn-ghost mt-3 flex w-full items-center justify-center">How was MK26? Leave a comment</LinkBtn>}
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

      <section className="mx-4 mb-5 rounded-2xl bg-card px-4 text-sm">
        <Link href="/feed?show=mine" className="flex justify-between border-b border-line py-3 font-bold text-cyan">My bets <span aria-hidden>›</span></Link>
        <button type="button" aria-expanded={history} onClick={() => setHistory(!history)} className="flex w-full items-center justify-between py-3 font-bold text-cyan">
          Balance history <FoldArrow open={history} />
        </button>
        {history && (
          <ul className="flex flex-col gap-1 pb-3">
            {me.ledger.length === 0 && <li className="text-muted">Nothing yet.</li>}
            {me.ledger.map((l) => (
              <li key={l.id} className="flex justify-between border-b border-line py-1 last:border-0">
                <span className="text-muted">{timeIE(l.at)} · {LEDGER_LABEL[l.type] ?? l.type}{l.note ? ` · ${l.note}` : ""}</span>
                <span className={l.amountCents >= 0 ? "text-go" : "text-orange"}>{euro(l.amountCents, { sign: true })}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {racer && <RacerStats racer={racer} />}

      <Sheet open={photoOpen} onClose={() => setPhotoOpen(false)} title="Your photo">
        <PhotoCapture value={photo} onChange={setPhoto} />
        <Btn
          className="btn-gold mt-4 w-full"
          disabled={photo === u.photo}
          onClick={async () => {
            try { await act("photo", { photoData: photo }); setPhotoOpen(false); toast.ok("Photo saved"); } catch (x) { err(x); }
          }}
        >
          Save
        </Btn>
      </Sheet>

      <Sheet open={nameOpen} onClose={() => setNameOpen(false)} title="Your name">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveName(typed);
          }}
        >
          <label className="label" htmlFor="chosen">NAME OR NICKNAME</label>
          <input id="chosen" className="input mt-1" maxLength={CHOSEN_NAME_MAX} autoComplete="off" placeholder={u.usualName} value={typed} onChange={(e) => setTyped(e.target.value)} />
          <p className="mt-2 text-sm text-muted">Everyone sees this, on the TV too. Up to {CHOSEN_NAME_MAX} letters.</p>
          <Btn className="btn-gold mt-4 w-full" busy={savingName} disabled={typed.trim().length < 2 || typed.trim() === u.chosenName}>Save</Btn>
        </form>
        {u.chosenName && <Btn className="btn-ghost mt-2 w-full" disabled={savingName} onClick={() => saveName(null)}>Go back to {u.usualName}</Btn>}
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
        {donate > 0 && <p className="mb-3 text-sm text-muted">Your name and donation will show in the comments.</p>}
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
            try { await act("cashOut", { donateCents: donate, revolut }); setCashOpen(false); toast.ok(donate ? "Thank you! 💛" : "You're on the payout list"); router.push("/comments"); } catch (x) { err(x); }
          }}
        >
          Confirm
        </Btn>
      </Sheet>
    </Shell>
  );
}
