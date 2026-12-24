"use client";
import { useMemo, useState } from "react";
import { act, ApiError, type MeData } from "@/lib/client";
import { euro, LINE_LABEL, MESSAGE_MAX } from "@/lib/format";
import * as L from "@/lib/lmsr";
import type { PublicState } from "@/lib/state";
import type { HeatView } from "./HeatCard";
import { Btn } from "./Btn";
import { toast } from "./Toast";
import { Avatar, Sheet } from "./ui";

export type BetPick = { heat: HeatView; racerId: string; line: "WIN" | "PROGRESS" | "ELIMINATED" };

export function BetSheet({ pick, board, me, onClose }: { pick: BetPick; board: PublicState; me: MeData | undefined; onClose: () => void }) {
  // Always price from the live heat, not the one captured when the sheet opened.
  const heat = board.heats.find((h) => h.id === pick.heat.id) ?? pick.heat;
  const balance = me?.me?.user.balanceCents ?? 0;
  const racer = board.racers.find((u) => u.id === pick.racerId);
  const r = heat.racers.findIndex((x) => x.id === pick.racerId); // racers are in market order
  const idx = useMemo(() => L.bundle(heat.racers.length, r, pick.line, heat.suddenDeath), [heat.racers.length, r, pick.line, heat.suddenDeath]);
  const fee = board.event.feeBps;
  const options = [
    ...board.event.stakeButtonsCents.map((c) => ({ key: String(c), label: euro(c, { whole: true }), cents: c, allIn: false })),
    { key: "ALL_IN", label: "ALL IN", cents: balance, allIn: true },
  ];
  const [sel, setSel] = useState(String(board.event.stakeButtonsCents[1] ?? options[0].key));
  const [moved, setMoved] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const chosen = options.find((o) => o.key === sel) ?? options[0];
  const quoteFor = (cents: number) => (cents > 0 ? L.quote(heat.q, heat.b, idx, cents, fee) : null);
  const q = quoteFor(chosen.cents);
  // Odds for the chosen stake: €2 and €10 show different odds from the €5 on the board.
  const odds = q ? L.stakeOdds(q.payoutCents, q.netCents) : L.fractionalOdds(L.bundlePrice(heat.q, heat.b, idx), fee);

  async function place(seen: number) {
    setBusy(true);
    try {
      await act("bet", {
        input: { heatId: heat.id, racerId: pick.racerId, line: pick.line, stake: chosen.allIn ? "ALL_IN" : chosen.cents, seenPayoutCents: seen, message },
      });
      toast.ok(`Bet placed: ${euro(chosen.cents)} pays ${euro(seen)} if ${racer?.name} ${pick.line === "WIN" ? "wins" : pick.line === "PROGRESS" ? "progresses" : "is eliminated"}`);
      onClose();
    } catch (e) {
      if (e instanceof ApiError && e.data.priceMoved) setMoved(e.data.payoutCents as number);
      else toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title="Confirm bet">
      <div className="mb-4 flex items-center gap-3 rounded-xl bg-card p-3">
        <Avatar user={racer} size={44} />
        <div className="flex-1">
          <div className="text-lg font-extrabold">{racer?.name}</div>
          <div className="text-sm text-muted">
            {LINE_LABEL[pick.line]} · {heat.label} · <span className="font-display text-gold">{odds}</span>
          </div>
        </div>
      </div>
      {heat.state !== "OPEN" && <p className="mb-3 rounded-lg bg-pink p-2 text-center font-bold text-bg">Betting just closed on this heat.</p>}
      <div className="mb-4 grid grid-cols-4 gap-2">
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
              className={`flex h-16 flex-col items-center justify-center rounded-xl border-2 ${
                sel === o.key ? "border-gold bg-cardhi" : "border-line bg-card"
              }`}
            >
              <span className="font-display text-sm">{o.label}</span>
              <span className="text-[11px] font-bold text-go">{qq ? `pays ${euro(qq.payoutCents)}` : "—"}</span>
            </Btn>
          );
        })}
      </div>
      {q && (
        <dl className="mb-4 grid grid-cols-2 gap-y-1 text-sm">
          <dt className="text-muted">Stake</dt>
          <dd className="text-right font-bold">{euro(chosen.cents)}</dd>
          <dt className="text-muted">To charity (5% fee)</dt>
          <dd className="text-right font-bold text-pinksoft">{euro(q.feeCents)}</dd>
          <dt className="text-muted">Pays if it lands</dt>
          <dd className="text-right font-display text-lg text-go">{euro(q.payoutCents)}</dd>
          <dt className="text-muted">Balance after</dt>
          <dd className="text-right font-bold">{euro(balance - chosen.cents)}</dd>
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
      <p className="mb-4 text-xs text-muted">The payout is locked when you confirm. Bigger stakes get a slightly lower multiple.</p>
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
