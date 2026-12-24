"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { act, ApiError, type MeData } from "@/lib/client";
import { canRace } from "@/lib/phase";
import { euro, LINE_LABEL, opensText, ordinal } from "@/lib/format";
import type { PublicState } from "@/lib/state";
import { BetSheet, type BetPick } from "./BetSheet";
import { Btn } from "./Btn";
import { HeatThread } from "./FeedList";
import { EditRacers } from "./admin/Rounds";
import { ResultSheet } from "./ResultSheet";
import { StaffBox, useAdminData } from "./Staff";
import { SwapInSheet } from "./SwapInSheet";
import { toast } from "./Toast";
import { AvatarLink, Confirm, NameLink, StateBadge } from "./ui";

export type HeatView = PublicState["heats"][number];
type Line = "WIN" | "PROGRESS" | "ELIMINATED";
const LINES: Line[] = ["WIN", "PROGRESS", "ELIMINATED"];

function MoneyOn({ plus, minus }: { plus: number; minus: number }) {
  return (
    <span className="whitespace-nowrap text-[13px] font-extrabold">
      <span className="text-go">{euro(plus, { sign: true, whole: true })}</span> <span className="text-dim">·</span>{" "}
      <span className="text-orange">−{euro(minus, { whole: true })}</span>
    </span>
  );
}

const rankColor = ["text-gold [text-shadow:2px_2px_0_#FF3D8B]", "text-[#C9C6F0] [text-shadow:2px_2px_0_#3DE0FF]", "text-orange", "text-muted"];

/** `onCollapse` adds a button that folds the card back up (the ALL tab). */
export function HeatCard({ heat, board, me, onCollapse }: { heat: HeatView; board: PublicState; me: MeData | undefined; onCollapse?: () => void }) {
  const router = useRouter();
  const viewer = me?.me?.user;
  const approved = viewer?.status === "APPROVED";
  const marshal = viewer?.role === "MARSHAL" || viewer?.role === "ADMIN";
  const admin = viewer?.role === "ADMIN";
  const myRacer = viewer?.racerId ?? null;
  const racingHere = !!myRacer && heat.racers.some((r) => r.id === myRacer);
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const [pick, setPick] = useState<BetPick | null>(null);
  const [confirmLock, setConfirmLock] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const onWii = heat.wiiSlot === "WII1" || heat.wiiSlot === "WII2";
  const [resultOpen, setResultOpen] = useState<null | "submit" | "edit">(null);
  const [busy, setBusy] = useState(false);
  const { data: adminData } = useAdminData();
  const nightOver = board.event.status === "NIGHT_OVER";
  const preRace = !canRace(board.event.status, heat);

  async function run(type: string, payload: Record<string, unknown>, ok?: string) {
    setBusy(true);
    try {
      await act(type, payload);
      if (ok) toast.ok(ok);
    } catch (e) {
      toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function tapBet(racerId: string, line: Line) {
    if (!me?.signedIn || !viewer) return router.push("/join");
    if (viewer.status === "PENDING") return toast.info("Waiting for approval");
    if (!me.me?.canBet.ok) return toast.err(me.me?.canBet.reason ?? "You can't bet right now.");
    setPick({ heat, racerId, line });
  }

  const slot = heat.wiiSlot === "WII1" || heat.wiiSlot === "WII2" ? heat.wiiSlot : null;
  // Who is in a sudden death race comes from the times, so it's redrawn on the Time Trial page, not edited here.
  const canEdit = admin && (heat.state === "APPROVED" || (!heat.suddenDeath && (heat.state === "OPEN" || heat.state === "LOCKED")));
  const marshalTools = !marshal ? [] : [
    heat.state === "OPEN" && !onWii && approved && !nightOver && !preRace && (
      <Btn key="swap" className="btn-staff w-full" onClick={() => setSwapOpen(true)}>Swap this heat in now</Btn>
    ),
    heat.state === "LOCKED" && !nightOver && (
      <Btn key="unlock" className="btn-staff-ghost w-full" disabled={busy} onClick={() => run("unlock", { heatId: heat.id }, "Unlocked")}>{heat.noBets ? "Unlock race" : "Unlock betting"}</Btn>
    ),
    heat.state === "TENTATIVE" && (
      <Btn key="approve" className="btn-staff w-full" disabled={busy} onClick={() => run("approveResult", { heatId: heat.id }, "Approved and settled")}>Approve result</Btn>
    ),
    heat.state === "APPROVED" && slot && (
      <Btn key="done" className="btn-staff w-full" disabled={busy} onClick={() => run("dismissWii", { slot }, `${board.event.wiiNames[slot]} cleared, next heat loaded`)}>Done · load the next heat</Btn>
    ),
  ].filter(Boolean);

  const showResult = heat.result && (heat.state === "TENTATIVE" || heat.state === "APPROVED");
  const sorted = heat.racers.slice().sort((a, b) => a.lines.WIN.pays5Cents - b.lines.WIN.pays5Cents);

  return (
    <section className="rounded-2xl bg-panel/60 pb-3">
      <div className="flex items-center justify-between px-4 pb-1.5 pt-3">
        <div className="flex flex-col gap-0.5">
          <span className="text-[11px] font-extrabold tracking-[0.14em] text-cyan">
            {heat.roundLabel.toUpperCase()} · ONE GP{heat.wiiSlot === "WII1" || heat.wiiSlot === "WII2" ? ` · ${board.event.wiiNames[heat.wiiSlot].toUpperCase()}` : ""}
          </span>
          <h2 className="hud-title text-4xl leading-none">{heat.label.toUpperCase()}</h2>
        </div>
        <div className="flex flex-col items-end gap-1 rounded-xl border-2 border-line bg-panel px-2.5 py-1.5">
          {preRace && heat.state === "OPEN" ? (
            <span className="text-[10px] font-extrabold tracking-[0.1em] text-cyan">PRE-RACE</span>
          ) : (
            <StateBadge state={heat.state} lockedBy={heat.lockedBy} noBets={heat.noBets} />
          )}
        </div>
      </div>
      {onCollapse && (
        <button type="button" aria-expanded onClick={onCollapse} className="flex h-10 w-full items-center justify-center gap-1.5 text-xs font-bold text-muted">
          Hide details <span aria-hidden>▴</span>
        </button>
      )}

      {showResult && heat.result ? (
        <ResultView heat={heat} board={board} />
      ) : heat.suddenDeath ? (
        <div className="flex flex-col gap-1.5 px-3 pt-1">
          <p className="px-1 text-sm font-bold text-orange">The winner goes into Round 1. Everyone else is out. No betting on this race.</p>
          {heat.racers.map((r) => (
            <div key={r.id} className={`flex items-center gap-2.5 rounded-xl p-2 ${r.id === myRacer ? "border-2 border-pink bg-cardhi" : "bg-card"}`}>
              <AvatarLink user={racer(r.id)} />
              <NameLink user={racer(r.id)} className="truncate text-[15px] font-extrabold" />
              {r.id === myRacer && <span className="text-[10px] font-extrabold text-pinksoft">THAT&apos;S YOU</span>}
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="flex justify-between px-4 pb-1.5 text-[10px] font-bold tracking-[0.08em] text-muted">
            <span>ODDS · €5 PAYS</span>
            <span>MONEY ON</span>
          </div>
          <div className="flex flex-col gap-1.5 px-3">
            {sorted.map((r, i) => {
              const u = racer(r.id);
              const mine = !!myRacer && r.id === myRacer;
              return (
                <div key={r.id}>
                  {i === 2 && heat.racers.length > 2 && (
                    <div className="mb-1.5 flex items-center gap-2 px-1">
                      <div className="flex-1 border-t-[3px] border-dashed border-gold" />
                      <span className="text-[10px] font-extrabold tracking-[0.12em] text-gold">TOP 2 PROGRESS</span>
                      <div className="flex-1 border-t-[3px] border-dashed border-gold" />
                    </div>
                  )}
                  <div className={`flex flex-col gap-1.5 rounded-xl p-2 ${mine ? "border-2 border-pink bg-cardhi" : "bg-card"}`}>
                    <div className="grid grid-cols-[38px_30px_minmax(0,1fr)_auto] items-center gap-2">
                      <span className={`text-center font-display text-2xl italic leading-none ${rankColor[i] ?? "text-muted"}`}>
                        {i + 1}
                        <span className="text-[11px]">{ordinal(i + 1).slice(-2).toUpperCase()}</span>
                      </span>
                      <AvatarLink user={u} />
                      <div className="flex min-w-0 flex-col">
                        <NameLink user={u} className="truncate text-[15px] font-extrabold" />
                        {mine && <span className="text-[10px] font-extrabold text-pinksoft">THAT&apos;S YOU</span>}
                      </div>
                      <MoneyOn plus={r.plusCents} minus={r.minusCents} />
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {LINES.map((line) => {
                        const L = r.lines[line];
                        const blockedOwnGp = racingHere && (r.id !== myRacer || line === "ELIMINATED");
                        const disabled =
                          heat.state !== "OPEN" || nightOver || preRace || heat.noBets || blockedOwnGp || (heat.racers.length <= 2 && line !== "WIN");
                        const style =
                          line === "WIN" ? "bg-gold text-bg" : line === "PROGRESS" ? "bg-go text-[#062014]" : "border-2 border-line2 text-ink";
                        return (
                          <Btn
                            key={line}
                            disabled={disabled}
                            onClick={() => tapBet(r.id, line)}
                            aria-label={`${LINE_LABEL[line]} ${u?.name}: ${L.odds}, €5 pays ${euro(L.pays5Cents)}`}
                            className={`flex h-14 flex-col items-center justify-center gap-px rounded-[10px] ${style}`}
                          >
                            <span className="text-[10px] font-extrabold tracking-[0.08em]">{line}</span>
                            <span className="font-display text-base leading-none">{L.odds}</span>
                            <span className="text-[11px] font-bold">{euro(L.pays5Cents)}</span>
                          </Btn>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {heat.noBets && (
            <p className="px-4 pt-2 text-xs font-bold text-cyan">No betting on this race.</p>
          )}
          {preRace && (
            <p className="px-4 pt-2 text-xs font-bold text-cyan">Pre-race: {opensText(board.event.startsAt).toLowerCase()}.</p>
          )}
          {racingHere && heat.state === "OPEN" && (
            <p className="px-4 pt-2 text-xs font-bold text-pinksoft">You&apos;re racing in this GP: you can only back yourself to Win or Progress.</p>
          )}
        </>
      )}

      {/* Actions */}
      <div className="flex flex-col gap-2 px-3 pt-3">
        {heat.state === "OPEN" && onWii && approved && !nightOver && !preRace && (
          <Btn className="btn-pink h-[50px] w-full font-display text-[17px] italic" onClick={() => setConfirmLock(true)}>
            🏁 START RACE{heat.noBets ? "" : " · LOCK BETS"}
          </Btn>
        )}
        {heat.state === "LOCKED" && approved && !preRace && (
          <Btn className="btn-gold w-full" onClick={() => setResultOpen("submit")}>Submit result</Btn>
        )}
        {heat.state === "TENTATIVE" && approved && (
          <div className="grid grid-cols-2 gap-2">
            <Btn className="btn-go" disabled={busy} onClick={() => run("vote", { heatId: heat.id, kind: "CONFIRM" }, "Confirmed ✓")}>Confirm ✓</Btn>
            <Btn className="btn-ghost" disabled={busy} onClick={() => run("vote", { heatId: heat.id, kind: "CONTEST" }, "Contested ⚑")}>Contest ⚑</Btn>
          </div>
        )}
        {heat.state === "TENTATIVE" && approved && (
          <Btn className="text-xs font-bold text-muted underline" onClick={() => setResultOpen("submit")}>Wrong order? Submit a correction</Btn>
        )}
        {marshalTools.length > 0 && <StaffBox role="MARSHAL"><div className="flex flex-col gap-2">{marshalTools}</div></StaffBox>}
        {canEdit && (
          <StaffBox role="ADMIN" title="Edit this heat" fold>
            {heat.state === "APPROVED" ? (
              <Btn className="btn-staff w-full" onClick={() => setResultOpen("edit")}>Edit the approved result</Btn>
            ) : (
              adminData && <EditRacers key={heat.racers.map((r) => r.id).join()} heatId={heat.id} racerIds={heat.racers.map((r) => r.id)} data={adminData} />
            )}
          </StaffBox>
        )}
      </div>

      {!heat.noBets && <HeatThread heatId={heat.id} />}

      <Confirm
        open={confirmLock && onWii}
        title={heat.noBets ? `Start ${heat.label}?` : `Lock ${heat.label}?`}
        body={heat.noBets ? "The race starts. Marshals can unlock it if it was a mistake." : "Please lock this heat if it has started! This freezes betting for everyone"}
        confirmLabel="Start race"
        busy={busy}
        onClose={() => setConfirmLock(false)}
        onConfirm={async () => {
          await run("lock", { heatId: heat.id }, `${heat.label} started`);
          setConfirmLock(false);
        }}
      />
      {pick && <BetSheet pick={pick} board={board} me={me} onClose={() => setPick(null)} />}
      {swapOpen && <SwapInSheet heat={heat} board={board} onClose={() => setSwapOpen(false)} />}
      {resultOpen && (
        <ResultSheet heat={heat} board={board} mode={resultOpen} onClose={() => setResultOpen(null)} />
      )}
    </section>
  );
}

function ResultView({ heat, board }: { heat: HeatView; board: PublicState }) {
  const r = heat.result!;
  const user = (id: string) => board.users.find((u) => u.id === id);
  const racer = (id: string) => board.racers.find((x) => x.id === id);
  const tentative = !r.approved;
  return (
    <div className="flex flex-col gap-2 px-3">
      {tentative && (
        <div className="rounded-lg bg-gold px-3 py-1 text-center font-display text-sm italic tracking-wider text-bg">TENTATIVE</div>
      )}
      {r.order.map((id, i) => (
        <div key={id} className={`grid grid-cols-[38px_30px_minmax(0,1fr)] items-center gap-2 rounded-xl p-2 ${i < (heat.suddenDeath ? 1 : 2) ? "bg-cardhi" : "bg-card"}`}>
          <span className={`text-center font-display text-2xl italic leading-none ${rankColor[i]}`}>
            {i + 1}
            <span className="text-[11px]">{ordinal(i + 1).slice(-2).toUpperCase()}</span>
          </span>
          <AvatarLink user={racer(id)} />
          <NameLink user={racer(id)} className="text-[15px] font-extrabold" />
        </div>
      ))}
      <p className="text-xs text-muted">
        Submitted by <b className="text-ink">{r.submittedBy}</b>
        {r.approvedBy && (
          <>
            {" "}· approved by <b className="text-ink">{r.approvedBy}</b>
          </>
        )}
      </p>
      {(r.confirms.length > 0 || r.contests.length > 0) && (
        <p className="text-xs">
          {r.confirms.length > 0 && <span className="text-go">✓ {r.confirms.join(", ")} </span>}
          {r.contests.length > 0 && <span className="text-orange">⚑ {r.contests.join(", ")}</span>}
        </p>
      )}
      {!heat.suddenDeath && (
      <div className="rounded-xl bg-card p-3">
        <div className="label mb-2">{tentative ? "TENTATIVE PAYOUTS" : "PAYOUTS"}</div>
        {r.payouts.length === 0 ? (
          <p className="text-sm text-muted">No winning bets on this heat.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {r.payouts.map((p) => (
              <li key={p.betId} className="flex justify-between gap-2">
                <span className="truncate">
                  <NameLink user={user(p.userId)} className="font-bold" /> · {LINE_LABEL[p.line as Line]} {p.racerName} ({euro(p.stakeCents)})
                </span>
                <span className="font-display text-go">{euro(p.payoutCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 border-t border-line pt-2 text-xs text-muted">
          House result to charity: <b className={r.houseCents >= 0 ? "text-go" : "text-orange"}>{euro(r.houseCents)}</b>
        </div>
      </div>
      )}
    </div>
  );
}
