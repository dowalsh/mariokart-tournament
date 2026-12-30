"use client";
import Link from "next/link";
import { useState } from "react";
import { Btn, LinkBtn, Loading, usePending } from "@/components/Btn";
import { canCashOut, CashOutStatus } from "@/components/CashOut";
import { usePostSeason } from "@/components/Mode";
import { PhotoCapture } from "@/components/PhotoCapture";
import { useAuthMode } from "@/components/Providers";
import { Experience, RacerStats } from "@/components/RacerProfile";
import { Shell } from "@/components/Shell";
import { SignOut } from "@/components/SignOut";
import { toast } from "@/components/Toast";
import { canTopUp, openTopUp, PendingTopUps } from "@/components/TopUp";
import { Avatar, Sheet, FoldArrow } from "@/components/ui";
import { act, ApiError, useBoard, useMe, useRacers } from "@/lib/client";
import { euro, LEDGER_LABEL, timeIE } from "@/lib/format";
import { CHOSEN_NAME_MAX } from "@/lib/shownName";

const err = (e: unknown) => toast.err(e instanceof ApiError ? e.message : "Something went wrong.");

export default function MePage() {
  const { data } = useMe();
  const { data: board } = useBoard();
  const { data: racers } = useRacers();
  const [history, setHistory] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photo, setPhoto] = useState<string | null>(null);
  const [nameOpen, setNameOpen] = useState(false);
  const [typed, setTyped] = useState("");

  const [savingName, startName] = usePending();
  const saveName = (name: string | null) =>
    startName(async () => {
      try { await act("chosenName", { name }); setNameOpen(false); toast.ok("Name saved"); } catch (x) { err(x); }
    });

  const post = usePostSeason();
  const { clerk } = useAuthMode();

  if (!data) return <Shell><Loading /></Shell>;
  const me = data.me;
  if (!me)
    return (
      <Shell>
        <div className="flex flex-col items-center gap-4 p-8 text-center">
          <h1 className="hud-title text-3xl">ME</h1>
          {post ? (
            <>
              <p className="text-muted">Sign in to see your own profile and bets. Everything else is open to everyone.</p>
              <LinkBtn href={clerk ? "/sign-in?redirect_url=/me" : "/dev"} className="btn-gold">Sign in</LinkBtn>
            </>
          ) : (
            <>
              <p className="text-muted">Join to bet. Everything else is open to watch.</p>
              <LinkBtn href="/join" className="btn-gold">Join!</LinkBtn>
            </>
          )}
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

      {/* Between tournaments, only if there's still money to sort out. */}
      {(!post || u.balanceCents !== 0 || (me.cashOut && !me.cashOut.paidAt && me.cashOut.payoutCents > 0)) && <div className="mx-4 mb-4 rounded-2xl bg-card p-4">
        <div className="label">BALANCE</div>
        <div className={`font-display text-4xl ${u.balanceCents < 0 ? "text-pink" : ""}`}>{euro(u.balanceCents)}</div>
        {!me.canBet.ok && <p className="mt-1 text-sm font-bold text-orange">{me.canBet.reason}</p>}
        {canTopUp(board, data) && (
          <>
            <Btn className="btn-gold mt-3 w-full" onClick={() => openTopUp()}>Top up</Btn>
            <PendingTopUps me={me} />
          </>
        )}
        {me.cashOut && <CashOutStatus cashOut={me.cashOut} />}
        {nightOver && (canCashOut(board, data)
          ? <LinkBtn href="/comments" className="btn-gold mt-3 flex w-full items-center justify-center">Cash out</LinkBtn>
          : <LinkBtn href="/comments" className="btn-ghost mt-3 flex w-full items-center justify-center">How was MK26? Leave a comment</LinkBtn>)}
      </div>}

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
    </Shell>
  );
}
