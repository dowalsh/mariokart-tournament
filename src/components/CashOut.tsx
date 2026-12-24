"use client";
import { useState } from "react";
import { act, ApiError, useBoard, useMe, type MeData } from "@/lib/client";
import { euro } from "@/lib/format";
import type { PublicState } from "@/lib/state";
import { Btn } from "./Btn";
import { toast } from "./Toast";
import { Sheet } from "./ui";

const err = (e: unknown) => toast.err(e instanceof ApiError ? e.message : "Something went wrong.");

/** Night over, money left, and not cashed out yet. */
export const canCashOut = (board: PublicState | undefined, me: MeData | undefined) =>
  board?.event.status === "NIGHT_OVER" && !!me?.me && !me.me.cashOut && me.me.user.balanceCents > 0;

export function CashOutStatus({ cashOut }: { cashOut: { donateCents: number; payoutCents: number; paidAt: Date | null } }) {
  return (
    <p className="mt-2 text-sm text-muted">
      You donated <b className="text-go">{euro(cashOut.donateCents)}</b>.{" "}
      {!cashOut.payoutCents ? "Thanks!" : cashOut.paidAt ? "Paid out. Thanks!" : `${euro(cashOut.payoutCents)} is on the admin's payout list.`}
    </p>
  );
}

/** Your balance and the Cash out button, then what you did with it. Nothing for anyone with nothing to cash out. */
export function CashOut() {
  const { data: board } = useBoard();
  const { data } = useMe();
  const [open, setOpen] = useState(false);
  const [donate, setDonate] = useState(0);
  const [revolut, setRevolut] = useState("");
  const me = data?.me;
  const can = canCashOut(board, data);
  if (!me || !(can || me.cashOut)) return null;
  const u = me.user;
  return (
    <section className="rounded-2xl bg-card p-4">
      {can && (
        <>
          <div className="label">YOUR BALANCE</div>
          <div className="font-display text-4xl">{euro(u.balanceCents)}</div>
          <Btn className="btn-gold mt-3 w-full" onClick={() => { setDonate(0); setRevolut(u.revolutHandle ?? ""); setOpen(true); }}>Cash out</Btn>
        </>
      )}
      {me.cashOut && <><div className="label">CASHED OUT</div><CashOutStatus cashOut={me.cashOut} /></>}
      <Sheet open={open} onClose={() => setOpen(false)} title="Cash out">
        <p className="mb-3 text-muted">Optional charity donation</p>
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
            try { await act("cashOut", { donateCents: donate, revolut }); setOpen(false); toast.ok(donate ? "Thank you! 💛" : "You're on the payout list"); } catch (x) { err(x); }
          }}
        >
          Confirm
        </Btn>
      </Sheet>
    </section>
  );
}
