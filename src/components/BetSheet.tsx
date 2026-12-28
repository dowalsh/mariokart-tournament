"use client";
import { useMemo, useState } from "react";
import { act, ApiError, type MeData } from "@/lib/client";
import { byPlace, euro, lineLabel, MESSAGE_MAX } from "@/lib/format";
import { racerColor } from "@/lib/racerColors";
import * as L from "@/lib/lmsr";
import type { PublicState } from "@/lib/state";
import type { HeatView } from "./HeatCard";
import { Btn } from "./Btn";
import { OddsInfo } from "./OddsInfo";
import { toast } from "./Toast";
import { openTopUp } from "./TopUp";
import { Avatar, Sheet } from "./ui";

export type BetPick = { heat: HeatView; racerId: string; line: "WIN" | "PROGRESS" | "ELIMINATED" };

const LANDS = { WIN: "wins", PROGRESS: "progresses", ELIMINATED: "is eliminated" };
const FINAL_LANDS = { WIN: "comes 1st", PROGRESS: "comes 1st or 2nd", ELIMINATED: "comes 3rd or 4th" };

export function BetSheet({ pick, board, me, onClose }: { pick: BetPick; board: PublicState; me: MeData | undefined; onClose: () => void }) {
  // Always price from the live heat, not the one captured when the sheet opened.
  const heat = board.heats.find((h) => h.id === pick.heat.id) ?? pick.heat;
  const balance = me?.me?.user.balanceCents ?? 0;
  const racer = board.racers.find((u) => u.id === pick.racerId);
  const r = heat.racers.findIndex((x) => x.id === pick.racerId); // racers are in market order
  const idx = useMemo(() => L.bundle(heat.racers.length, r, pick.line, heat.through), [heat.racers.length, r, pick.line, heat.through]);
  const fee = board.event.feeBps;
  const options = [
    ...board.event.stakeButtonsCents.map((c) => ({ key: String(c), label: euro(c, { whole: true }), cents: c, allIn: false })),
    { key: "ALL_IN", label: "ALL IN", cents: balance, allIn: true },
  ];
  const [sel, setSel] = useState(String(board.event.stakeButtonsCents[1] ?? options[0].key));
  const [moved, setMoved] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [info, setInfo] = useState(false);
  const chosen = options.find((o) => o.key === sel) ?? options[0];
  const quoteFor = (cents: number) => (cents > 0 ? L.quote(heat.q, heat.b, idx, cents, fee) : null);
  const q = quoteFor(chosen.cents);

  async function place(seen: number) {
    setBusy(true);
    try {
      const bet = await act<{ quotedPayoutCents: number }>("bet", {
        input: { heatId: heat.id, racerId: pick.racerId, line: pick.line, stake: chosen.allIn ? "ALL_IN" : chosen.cents, seenPayoutCents: seen, message },
      });
      toast.ok(`Bet placed: ${euro(chosen.cents)} pays ${euro(bet.quotedPayoutCents)} if ${racer?.name} ${(byPlace(heat.label) ? FINAL_LANDS : LANDS)[pick.line]}`);
      onClose();
      if (chosen.cents >= balance) openTopUp({ allIn: true });
    } catch (e) {
      if (e instanceof ApiError && e.data.priceMoved) setMoved(e.data.payoutCents as number);
      else toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  // Swaps the sheet's content, so going back finds the stake and message as they were.
  if (info) {
    // Nothing to stake on ALL IN with an empty balance: explain the €5 odds from the board instead.
    const stakeCents = q ? chosen.cents : 500;
    const shown = q ?? L.quote(heat.q, heat.b, idx, stakeCents, fee);
    return (
      <Sheet key="info" open onClose={() => setInfo(false)} title="How the odds work">
        <OddsInfo odds={L.stakeOdds(shown.grossCents, stakeCents)} stakeCents={stakeCents} payoutCents={shown.payoutCents} racer={racer?.name ?? "this racer"} line={pick.line} final={byPlace(heat.label)} feeBps={fee} />
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={onClose} title="Confirm bet">
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-card p-3">
        <Avatar user={racer} size={44} color={racer && racerColor(heat, racer.id)} />
        <div className="flex-1">
          <div className="text-lg font-extrabold">{racer?.name}</div>
          <div className="text-sm text-muted">
            {lineLabel(pick.line, heat.label, heat.racers.length)} · {heat.label}
          </div>
        </div>
        {/* The odds from the board, which are for €5. */}
        <div className="flex flex-col items-end">
          <span className="font-display text-2xl leading-tight text-gold">{heat.racers[r]?.lines[pick.line].odds}</span>
          <span className="text-[11px] font-bold text-muted">for €5</span>
        </div>
      </div>
      {heat.state !== "OPEN" && <p className="mb-3 rounded-lg bg-pink p-2 text-center font-bold text-bg">Betting just closed on this heat.</p>}
      <dl className="mb-3 flex items-baseline justify-between border-b border-line pb-3">
        <dt className="label">CURRENT BALANCE</dt>
        <dd className="font-display text-xl leading-tight">{euro(balance)}</dd>
      </dl>
      <div className="mb-1 flex items-center justify-between">
        <span className="label">YOUR STAKE</span>
        <button type="button" onClick={() => setInfo(true)} className="-my-1 flex h-10 items-center gap-1.5 text-sm font-bold text-cyan">
          <span aria-hidden className="flex h-5 w-5 items-center justify-center rounded-full border-2 border-cyan text-xs font-extrabold">i</span>
          How the odds work
        </button>
      </div>
      {/* Every stake has its own odds. */}
      <div className="mb-4 grid grid-cols-4 gap-1.5">
        {options.map((o) => {
          const qq = quoteFor(o.cents);
          const tooMuch = o.cents > balance || o.cents <= 0;
          return (
            <Btn
              key={o.key}
              disabled={tooMuch}
              onClick={() => {
                setSel(o.key);
                setMoved(null);
              }}
              className={`flex h-[84px] flex-col items-center justify-center gap-0.5 rounded-xl border-2 ${
                sel === o.key ? "border-gold bg-cardhi" : "border-line bg-card"
              }`}
            >
              <span className={`flex h-[30px] items-center whitespace-nowrap font-display ${o.allIn ? "text-lg" : "text-2xl"}`}>{o.label}</span>
              <span className="font-display text-base leading-tight text-gold">{qq ? L.stakeOdds(qq.grossCents, o.cents) : "—"}</span>
              <span className="whitespace-nowrap text-[11px] font-bold text-go">{qq ? `pays ${euro(qq.payoutCents)}` : ""}</span>
            </Btn>
          );
        })}
      </div>
      {q && (
        <dl className="mb-4 grid grid-cols-[1fr_auto] gap-y-1 text-sm">
          <dt className="text-muted">Stake</dt>
          <dd className="text-right font-bold">{euro(chosen.cents)}</dd>
          <dt className="text-muted">Winnings</dt>
          <dd className="text-right font-bold">{euro(q.winningsCents)}</dd>
          <dt className="text-muted">Charity fee ({fee / 100}%), only on winnings</dt>
          <dd className="text-right font-bold text-pinksoft">{euro(-q.feeCents)}</dd>
          <dt className="text-muted">Pays if it lands</dt>
          <dd className="text-right font-display text-lg text-go">{euro(q.payoutCents)}</dd>
        </dl>
      )}
      <div className="mb-4">
        <div className="mb-1 flex justify-between">
          <label className="label" htmlFor="bet-message">MESSAGE (OPTIONAL)</label>
          <span className="text-xs text-muted">{message.length}/{MESSAGE_MAX}</span>
        </div>
        <input
          id="bet-message"
          className="input"
          maxLength={MESSAGE_MAX}
          autoComplete="off"
          placeholder="Shown with your bet, on the TV too"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
        />
      </div>
      <p className="mb-4 text-xs text-muted">Your payout is locked when you confirm.</p>
      {q && (
        <dl className="mb-2 flex justify-between text-sm">
          <dt className="text-muted">Balance after bet</dt>
          <dd className="font-bold">{euro(balance - chosen.cents)}</dd>
        </dl>
      )}
      {moved != null ? (
        <div className="space-y-3">
          <p className="rounded-xl bg-gold p-3 text-center font-extrabold text-bg">
            Odds moved: {euro(chosen.cents)} now pays {euro(moved)}. Confirm?
          </p>
          <Btn className="btn-gold w-full" disabled={busy} onClick={() => place(moved)}>Confirm at {euro(moved)}</Btn>
        </div>
      ) : (
        <Btn className="btn-gold h-12 w-full text-lg" disabled={busy || !q || heat.state !== "OPEN"} onClick={() => (q ? place(q.payoutCents) : undefined)}>
          Confirm {euro(chosen.cents)} bet
        </Btn>
      )}
    </Sheet>
  );
}
