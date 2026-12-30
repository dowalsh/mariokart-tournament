"use client";
import { useState } from "react";
import { act, ApiError, useRacers, type MeData } from "@/lib/client";
import { BETTING_OPENS, canRace } from "@/lib/phase";
import { byPlace, euro, lineLabel, ordinal } from "@/lib/format";
import type { PublicState } from "@/lib/state";
import { BetSheet, type BetPick } from "./BetSheet";
import { Btn, LinkBtn } from "./Btn";
import { HeatThread } from "./FeedList";
import { KartIqTip } from "./KartIqTip";
import { MatchupAnalysis } from "./MatchupAnalysis";
import { MoneyTotal, rankColor } from "./HeatSummary";
import { OddsInfo } from "./OddsInfo";
import { CallOff } from "./admin/Races";
import { EditRacers } from "./admin/Rounds";
import { ResultSheet } from "./ResultSheet";
import { StaffBox, useAdminData } from "./Staff";
import { raceKicker } from "@/lib/raceName";
import { racerColor } from "@/lib/racerColors";
import { openLines } from "@/lib/lmsr";
import { isWii } from "@/lib/wii";
import { SwapInSheet } from "./SwapInSheet";
import { toast } from "./Toast";
import { openTopUp } from "./TopUp";
import { AvatarLink, byOdds, Confirm, NameLink, Sheet, StateBadge } from "./ui";

export type HeatView = PublicState["heats"][number];
type Line = "WIN" | "PROGRESS" | "ELIMINATED";

/** Staked for them over staked against them, at the end of their row. */
function MoneyOn({ plus, minus }: { plus: number; minus: number }) {
  return (
    <span className="flex flex-col items-end gap-1.5 whitespace-nowrap text-xs font-extrabold leading-none">
      <span className="text-go">{euro(plus, { sign: true, total: true })}</span>
      <span className="text-orange">−{euro(minus, { total: true })}</span>
    </span>
  );
}

/** `bare` leaves out the heading, for the ALL tab, where HeatSummary sits above it. */
export function HeatCard({ heat, board, me, bare }: { heat: HeatView; board: PublicState; me: MeData | undefined; bare?: boolean }) {
  const viewer = me?.me?.user;
  const approved = viewer?.status === "APPROVED";
  const marshal = viewer?.role === "MARSHAL" || viewer?.role === "ADMIN";
  const admin = viewer?.role === "ADMIN";
  const myRacer = viewer?.racerId ?? null;
  const racingHere = !!myRacer && heat.racers.some((r) => r.id === myRacer);
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const { data: profiles } = useRacers();
  const [pick, setPick] = useState<BetPick | null>(null);
  const [askJoin, setAskJoin] = useState(false); // someone watching without an account tapped a bet
  const [oddsInfo, setOddsInfo] = useState(false);
  const [confirmLock, setConfirmLock] = useState(false);
  const [confirmUndo, setConfirmUndo] = useState(false);
  const [swapOpen, setSwapOpen] = useState(false);
  const onWii = isWii(heat.wiiSlot);
  const placed = byPlace(heat.label); // the final or a custom race: nobody goes through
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
    if (!me) return; // still loading who this is
    if (!viewer) return setAskJoin(true);
    if (viewer.status === "PENDING") return toast.info("Waiting for approval");
    if (me.me?.canBet.broke) return openTopUp();
    if (!me.me?.canBet.ok) return toast.err(me.me?.canBet.reason ?? "You can't bet right now.");
    setPick({ heat, racerId, line });
  }

  const slot = isWii(heat.wiiSlot) ? heat.wiiSlot : null;
  // Finished: does another race load on this Wii?
  const more = !!slot && (board.heats.some((h) => h.forWii === slot && !isWii(h.wiiSlot)) || (board.event.wiis.includes(slot) && board.upNext.length > 0));
  const canEdit = admin && (heat.state === "APPROVED" || heat.state === "OPEN" || heat.state === "LOCKED" || (heat.custom && !heat.suddenDeath));
  const open = openLines(heat.racers.length, heat.through);
  const { through } = heat;
  const lines: Line[] = through === 1 ? open : ["WIN", "PROGRESS", "ELIMINATED"];
  const marshalTools = !marshal ? [] : [
    heat.state === "OPEN" && !onWii && approved && !nightOver && !preRace && (
      <Btn key="swap" className="btn-staff w-full" onClick={() => setSwapOpen(true)}>{heat.custom ? "Swap this race in now" : "Swap this heat in now"}</Btn>
    ),
    heat.state === "LOCKED" && !nightOver && (
      <Btn key="unlock" className="btn-staff-ghost w-full" disabled={busy} onClick={() => run("unlock", { heatId: heat.id }, "Unlocked")}>{heat.noBets ? "Unlock race" : "Unlock betting"}</Btn>
    ),
    heat.state === "TENTATIVE" && (
      <Btn key="approve" className="btn-staff w-full" disabled={busy} onClick={() => run("approveResult", { heatId: heat.id }, "Approved and settled")}>Approve result</Btn>
    ),
    heat.state === "TENTATIVE" && !nightOver && (
      <Btn key="undo" className="btn-staff-ghost w-full" disabled={busy} onClick={() => setConfirmUndo(true)}>Undo result</Btn>
    ),
    heat.state === "APPROVED" && slot && (
      <Btn key="done" className="btn-staff w-full" disabled={busy} onClick={() => run("dismissWii", { slot }, `${board.event.wiiNames[slot]} cleared${more ? ", next race loaded" : ""}`)}>{more ? "Done · load the next race" : `Done · clear ${board.event.wiiNames[slot]}`}</Btn>
    ),
  ].filter(Boolean);

  const showResult = heat.result && (heat.state === "TENTATIVE" || heat.state === "APPROVED");
  const sorted = byOdds(heat.racers);

  return (
    <section className={bare ? "pb-3 pt-3" : "rounded-2xl bg-panel/60 pb-3"}>
      {!bare && (
      <div className="flex items-end justify-between gap-3 px-4 pb-1.5 pt-2">
        <div className="min-w-0">
          <span className="block text-[10px] font-extrabold leading-none tracking-[0.14em] text-cyan">{raceKicker(heat, slot && board.event.wiiNames[slot])}</span>
          <h2 className="mt-1 flex items-baseline gap-2">
            <span className="hud-title shrink-0 pr-1 text-[28px] leading-none">{heat.label.toUpperCase()}</span>
            {heat.track && <span className="truncate text-sm font-extrabold leading-none">{heat.track}</span>}
          </h2>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-1.5 leading-none">
          {preRace && heat.state === "OPEN" ? (
            <span className="text-[10px] font-extrabold tracking-[0.1em] text-cyan">PRE-RACE</span>
          ) : (
            <StateBadge state={heat.state} lockedBy={heat.lockedBy} noBets={heat.noBets} />
          )}
          {!heat.noBets && <MoneyTotal heat={heat} />}
        </div>
      </div>
      )}
      {showResult && heat.result ? (
        <>
          <ResultView heat={heat} board={board} />
          <div className="flex justify-end px-2 pt-1"><MatchupAnalysis race={heat} racers={board.racers} /></div>
        </>
      ) : (
        <>
          {heat.suddenDeath && <p className="px-4 pb-2 text-sm font-bold text-orange">{through === 1 ? "The winner goes" : "The top 2 go"} into Round 1. Everyone else is out.</p>}
          <div className="flex flex-col gap-1 px-2">
            {sorted.map((r, i) => {
              const u = racer(r.id);
              const mine = !!myRacer && r.id === myRacer;
              const profile = profiles?.find((p) => p.id === r.id);
              return (
                <div key={r.id}>
                  {i === through && !placed && (
                    <div className="mb-1 flex items-center gap-2 px-1 leading-none">
                      <div className="flex-1 border-t-[3px] border-dashed border-gold" />
                      <span className="text-[10px] font-extrabold tracking-[0.12em] text-gold">{through === 1 ? "WINNER GOES THROUGH" : "TOP 2 PROGRESS"}</span>
                      <div className="flex-1 border-t-[3px] border-dashed border-gold" />
                    </div>
                  )}
                  {/* One line per racer, so the title and all four fit on a phone without scrolling. */}
                  <div className={`grid ${heat.noBets ? "" : "grid-cols-[minmax(0,1.15fr)_minmax(0,1.95fr)_34px]"} items-center gap-1.5 rounded-xl p-1 pl-2 ${mine ? "border-2 border-pink bg-cardhi" : "bg-card"}`}>
                    <div className="flex min-w-0 flex-col">
                      <NameLink user={u} className={`truncate font-extrabold leading-[18px] ${(u?.name.length ?? 0) > 12 ? "text-xs" : "text-sm"} ${mine ? "text-pinksoft" : ""}`} />
                      <div className="mt-0.5 flex h-[30px] items-center gap-1.5">
                        <AvatarLink user={u} size={30} color={racerColor(heat, r.id)} />
                        {profile && <KartIqTip value={profile.kartIq} />}
                      </div>
                    </div>
                    {!heat.noBets && <div className={`grid gap-1 ${through === 1 ? "grid-cols-2" : "grid-cols-3"}`}>
                      {lines.map((line) => {
                        const L = r.lines[line];
                        const blockedOwnGp = racingHere && (r.id !== myRacer || line === "ELIMINATED");
                        const disabled =
                          heat.state !== "OPEN" || nightOver || preRace || heat.noBets || blockedOwnGp || !open.includes(line);
                        const style =
                          line === "WIN" ? "bg-gold text-bg" : line === "PROGRESS" ? "bg-go text-[#062014]" : "border-2 border-hot bg-hot/15 text-ink";
                        return (
                          <Btn
                            key={line}
                            disabled={disabled}
                            onClick={() => tapBet(r.id, line)}
                            aria-label={`${lineLabel(line, heat.label, heat.racers.length)} ${u?.name}: ${L.odds}, €5 pays ${euro(L.pays5Cents)}`}
                            className={`flex h-[50px] min-w-0 flex-col items-center justify-center gap-px rounded-[10px] ${style}`}
                          >
                            <span className={`text-[9px] font-extrabold ${line === "ELIMINATED" ? "text-hot" : ""}`}>{placed ? lineLabel(line, heat.label, heat.racers.length) : line === "ELIMINATED" ? "ELIM." : line}</span>
                            <span className="font-display text-base leading-none">{L.odds}</span>
                            <span className="text-[11px] font-bold">{euro(L.pays5Cents)}</span>
                          </Btn>
                        );
                      })}
                    </div>}
                    {!heat.noBets && <MoneyOn plus={r.plusCents} minus={r.minusCents} />}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between gap-3 pl-4 pr-2 pt-1">
            <div className="text-xs">
              <p className={heat.noBets ? "font-bold text-cyan" : "text-muted"}>{heat.noBets ? "No betting on this race." : "Odds shown for a €5 bet"}</p>
              {/* The padding only makes it easier to tap: all 4 racers have to fit on screen. */}
              {!heat.noBets && <Btn type="button" className="-mb-3 pb-3 pr-3 font-bold text-cyan underline" onClick={() => setOddsInfo(true)}>How the odds work</Btn>}
            </div>
            <MatchupAnalysis race={heat} racers={board.racers} />
          </div>
          {oddsInfo && (
            <Sheet open onClose={() => setOddsInfo(false)} title="How the odds work">
              <OddsInfo example odds={sorted[0].lines.WIN.odds} stakeCents={500} payoutCents={sorted[0].lines.WIN.pays5Cents} racer={racer(sorted[0].id)?.name ?? "this racer"} line="WIN" final={placed} feeBps={board.event.feeBps} />
            </Sheet>
          )}
          {preRace && (
            <p className="px-4 pt-2 text-xs font-bold text-cyan">{BETTING_OPENS}.</p>
          )}
          {racingHere && heat.state === "OPEN" && !heat.noBets && (
            <p className="px-4 pt-2 text-xs font-bold text-pinksoft">You&apos;re racing in this one: you can only back yourself {placed ? (open.includes("PROGRESS") ? "for 1st or 1st/2nd" : "for 1st") : `to Win${through === 1 ? "" : " or Progress"}`}.</p>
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
            <Btn className="btn-go" disabled={busy} onClick={() => run("vote", { heatId: heat.id, kind: "CONFIRM" }, "You said this looks right ✓")}>This looks right</Btn>
            <Btn className="btn-ghost" disabled={busy} onClick={() => run("vote", { heatId: heat.id, kind: "CONTEST" }, "You said this looks wrong ⚑")}>This looks wrong</Btn>
          </div>
        )}
        {heat.state === "TENTATIVE" && approved && (
          <Btn className="text-xs font-bold text-muted underline" onClick={() => setResultOpen("submit")}>Wrong order? Submit a correction</Btn>
        )}
        {marshalTools.length > 0 && <StaffBox role="MARSHAL"><div className="flex flex-col gap-2">{marshalTools}</div></StaffBox>}
        {canEdit && (
          <StaffBox role="ADMIN" title={heat.custom && !heat.suddenDeath ? "Edit this race" : "Edit this heat"} fold>
            {heat.state === "APPROVED" ? (
              <div className="flex flex-col gap-2">
                <Btn className="btn-staff w-full" onClick={() => setResultOpen("edit")}>Edit the approved result</Btn>
                {!nightOver && <Btn className="btn-staff-ghost w-full" disabled={busy} onClick={() => setConfirmUndo(true)}>Undo the approved result</Btn>}
              </div>
            ) : (
              adminData && heat.state !== "TENTATIVE" && <EditRacers key={heat.racers.map((r) => r.id).join()} heatId={heat.id} racerIds={heat.racers.map((r) => r.id)} data={adminData} />
            )}
            {!heat.suddenDeath && heat.custom && heat.state !== "APPROVED" && <div className="mt-4 border-t border-line pt-4"><CallOff heat={heat} /></div>}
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
      <Confirm
        open={confirmUndo && !!showResult}
        title={`Undo the ${heat.label} result?`}
        body={`${heat.noBets ? "" : heat.state === "APPROVED" ? "Payouts are taken back and every bet is on again. " : "Nobody has been paid yet, and every bet stays on. "}The race goes back to racing. If it hasn't really started, tap ${heat.noBets ? "Unlock race" : "Unlock betting"} next.`}
        confirmLabel="Undo result"
        busy={busy}
        onClose={() => setConfirmUndo(false)}
        onConfirm={async () => {
          await run("undoResult", { heatId: heat.id, approved: heat.state === "APPROVED" }, `${heat.label} result undone`);
          setConfirmUndo(false);
        }}
      />
      <Sheet open={askJoin} onClose={() => setAskJoin(false)} title="You need to sign up to bet!">
        <LinkBtn href="/join" className="btn-gold w-full">Join</LinkBtn>
      </Sheet>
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
        <div key={id} className={`grid grid-cols-[38px_30px_minmax(0,1fr)] items-center gap-2 rounded-xl p-2 ${i < (heat.custom && !heat.suddenDeath ? 1 : heat.through) ? "bg-cardhi" : "bg-card"}`}>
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
      {!heat.noBets && (
      <div className="rounded-xl bg-card p-3">
        <div className="label mb-2">{tentative ? "TENTATIVE PAYOUTS" : "PAYOUTS"}</div>
        {r.payouts.length === 0 ? (
          <p className="text-sm text-muted">No winning bets on this heat.</p>
        ) : (
          <ul className="space-y-1 text-sm">
            {r.payouts.map((p) => (
              <li key={p.betId} className="flex justify-between gap-2">
                <span className="truncate">
                  <NameLink user={user(p.userId)} className="font-bold" /> · {lineLabel(p.line as Line, heat.label, heat.racers.length)} {p.racerName} ({euro(p.stakeCents)})
                </span>
                <span className="font-display text-go">{euro(p.payoutCents)}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 border-t border-line pt-2 text-xs text-muted">
          House result to charity: <b className={r.houseCents >= 0 ? "text-go" : "text-orange"}>{euro(r.houseCents, { total: true })}</b>
        </div>
      </div>
      )}
    </div>
  );
}
