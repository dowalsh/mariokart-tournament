"use client";
import { useEffect, useState } from "react";
import { act, ApiError, useBoard, useMe, type MeData } from "@/lib/client";
import { euro, timeIE, TOP_UP_CENTS } from "@/lib/format";
import type { PublicState } from "@/lib/state";
import { Btn } from "./Btn";
import { toast } from "./Toast";
import { Sheet } from "./ui";

let show: (allIn: boolean) => void = () => {};

/** Opens the top-up pop-up from anywhere. `allIn` is for someone whose bet just emptied their balance. */
export const openTopUp = (opts: { allIn?: boolean } = {}) => show(!!opts.allIn);

/** Approved, and the night isn't over. */
export const canTopUp = (board: PublicState | undefined, me: MeData | undefined) =>
  me?.me?.user.status === "APPROVED" && !!board && board.event.status !== "NIGHT_OVER";

/** Top-ups an admin hasn't approved yet. */
export function PendingTopUps({ me }: { me: NonNullable<MeData["me"]> }) {
  return me.pendingTopUps.map((t) => (
    <p key={t.id} className="mt-2 text-sm font-bold text-gold">Waiting for approval: {euro(t.amountCents)}, sent at {timeIE(t.at)}</p>
  ));
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="mb-3 rounded-2xl bg-card p-4">
      <h3 className="mb-3 flex items-baseline gap-2.5">
        <span className="whitespace-nowrap font-display text-lg text-gold">STEP {n}</span>
        <span className="font-extrabold">{title}</span>
      </h3>
      {children}
    </section>
  );
}

/** The pop-up itself, once per page (in Shell). */
export function TopUpHost() {
  const { data: board } = useBoard();
  const { data } = useMe();
  const [open, setOpen] = useState(false);
  const [allIn, setAllIn] = useState(false);
  useEffect(() => {
    show = (a) => { setAllIn(a); setOpen(true); };
    return () => { show = () => {}; };
  }, []);
  const me = data?.me;
  if (!me || !board || !canTopUp(board, data)) return null;
  const amount = euro(TOP_UP_CENTS, { whole: true });
  const handle = board.event.revolutUrl.match(/revolut\.me\/([^/?#]+)/i)?.[1];
  const to = handle ? `@${handle}` : "the admin";
  return (
    <Sheet open={open} onClose={() => setOpen(false)} title={allIn ? "You're all in!" : "Top up"}>
      {allIn && <p className="-mt-2 mb-4 text-muted">That bet emptied your balance. Top up to keep betting.</p>}
      <Step n={1} title={`Rev ${amount} to ${to}`}>
        <a href={board.event.revolutUrl} target="_blank" rel="noreferrer" className="btn-gold w-full">Open Revolut</a>
        <p className="mt-2 text-sm text-muted">Reference: <b className="text-ink">{me.user.paymentRef}</b></p>
        <p className="mt-1 text-sm font-bold">You can always cash out at the end of the night.</p>
      </Step>
      <Step n={2} title="Tell us you've paid">
        <Btn
          className="btn-gold w-full"
          onClick={async () => {
            try {
              await act("requestTopUp", { amountCents: TOP_UP_CENTS });
              setOpen(false);
              toast.ok(`${amount} sent for approval`);
            } catch (x) {
              toast.err(x instanceof ApiError ? x.message : "Something went wrong.");
            }
          }}
        >
          I&apos;ve paid {amount}
        </Btn>
        <p className="mt-2 text-sm text-muted">It&apos;s added to your balance once an admin approves it.</p>
        <PendingTopUps me={me} />
      </Step>
    </Sheet>
  );
}
