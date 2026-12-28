"use client";
import { hotseatText } from "@/components/Hotseat";
import { TestBanner } from "@/components/TestBanner";
import QRCode from "qrcode";
import { Fragment, useEffect, useState } from "react";
import { TvBets } from "@/components/tv/TvBets";
import { TvBracket } from "@/components/tv/TvBracket";
import { TvComments } from "@/components/tv/TvComments";
import { TvFinale } from "@/components/tv/TvFinale";
import { TvRankings } from "@/components/tv/TvRankings";
import { matchupsNow, TvMatchups } from "@/components/tv/TvMatchups";
import { TvIqRow } from "@/components/tv/TvIqRow";
import { TvLeaders } from "@/components/tv/TvLeaders";
import { TvSpotlight } from "@/components/tv/TvSpotlight";
import { TvTicker } from "@/components/tv/TvTicker";
import { Avatar, byOdds } from "@/components/ui";
import { UpNext } from "@/components/UpNext";
import { useBoard, usePastFacts, usePublicComments, useRacers } from "@/lib/client";
import { useSpotlight } from "@/lib/useSpotlight";
import { beforeNight, BETTING_OPENS, inFinal } from "@/lib/phase";
import { tvScreens } from "@/lib/tvScreens";
import { formatTime } from "@/lib/timeTrial";
import { euro, lineLabel } from "@/lib/format";
import { racerColor } from "@/lib/racerColors";
import type { PublicState } from "@/lib/state";

// TV board (spec 7.2): fixed URL, no sign-in, read-only, 16:9. How long each screen stays up is an admin setting.
const rankColor = ["text-gold [text-shadow:3px_3px_0_#FF3D8B]", "text-[#C9C6F0] [text-shadow:3px_3px_0_#3DE0FF]", "text-orange", "text-muted"];

export default function TvPage() {
  const { data: board } = useBoard();
  const { data: comments } = usePublicComments(board?.event.status === "NIGHT_OVER");
  // Matchup history is for a race that's still to finish.
  const facing = (["WII1", "WII2"] as const).map((s) => board?.heats.find((h) => h.wiiSlot === s && !h.result));
  const facts1 = usePastFacts(facing[0]?.racers.map((r) => r.id)).data;
  const facts2 = usePastFacts(facing[1]?.racers.map((r) => r.id)).data;
  const [i, setI] = useState(0);
  const [qr, setQr] = useState<string | null>(null);
  const [scale, setScale] = useState(1);
  const url = process.env.NEXT_PUBLIC_APP_URL || (typeof window !== "undefined" ? window.location.origin : "");

  const seconds = board?.event.tvSeconds ?? 15;
  useEffect(() => {
    const t = setInterval(() => setI((x) => x + 1), seconds * 1000);
    return () => clearInterval(t);
  }, [seconds]);
  useEffect(() => {
    QRCode.toDataURL(`${url}/join`, { margin: 1, width: 240, color: { dark: "#0B0B1A", light: "#F4F3FF" } }).then(setQr);
  }, [url]);
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / 1280, window.innerHeight / 720));
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  if (!board) return <div className="h-screen bg-bg" />;
  const races = [facts1, facts2].flatMap((all, n) => {
    const facts = all?.filter((f) => f.racerIds.length === 2);
    return facing[n] && facts?.length ? [{ heat: facing[n], facts }] : [];
  });
  const avail = tvScreens(board, !!comments?.items.length, races.length > 0);
  const matchups = matchupsNow(races, Math.floor(i / avail.length));
  const screen = avail[i % avail.length];
  const ending = screen === "FINALE" || screen === "COMMENTS"; // these two share the side panel
  const heat = screen === "WII1" || screen === "WII2" ? board.heats.find((h) => h.wiiSlot === screen) : undefined;
  const round = board.rounds[board.rounds.length - 1];
  const pct = Math.min(100, (board.event.charityCents / Math.max(1, board.event.targetCents)) * 100);
  const shortUrl = url.replace(/^https?:\/\//, "");

  return (
    <div className="fixed inset-0 overflow-hidden bg-bg">
      <div style={{ width: 1280, height: 720, transform: `scale(${scale})`, transformOrigin: "top left" }} className="flex flex-col">
        <div className="checker h-4 shrink-0" style={{ backgroundSize: "16px 16px", backgroundPosition: "0 0, 8px 8px" }} />
        <TestBanner big />
        <header className="flex items-center justify-between bg-panel px-9 py-3.5">
          <div className="flex min-w-0 items-center gap-5">
            {heat && !beforeNight(board.event.status) ? (
              <>
                <TvState state={heat.state} lockedBy={heat.lockedBy} />
                <span className="truncate pr-2 font-display text-3xl italic text-gold [text-shadow:3px_3px_0_#FF3D8B]">
                  {board.event.wiiNames[heat.wiiSlot as "WII1" | "WII2"].toUpperCase()} · {/* "QF A" and "SF A" already say the round. */}
                  {heat.roundLabel === heat.label || /^[QS]F /.test(heat.label) ? "" : `${heat.roundLabel.toUpperCase()} · `}{heat.label.toUpperCase()}
                </span>
              </>
            ) : screen === "MATCHUPS" && matchups && !beforeNight(board.event.status) ? (
              <>
                <span className="truncate pr-2 font-display text-3xl italic text-gold [text-shadow:3px_3px_0_#FF3D8B]">{matchups.heat.label.toUpperCase()}</span>
                <span className="shrink-0 font-display text-3xl text-go [text-shadow:0_0_18px_rgb(61_255_160/0.55)]">Matchup History</span>
              </>
            ) : (
              <span className="font-display text-3xl italic text-gold [text-shadow:3px_3px_0_#FF3D8B]">
                {screen === "BRACKET" && round && !beforeNight(board.event.status) ? `THE BRACKET${round.label === "Final" ? "" : ` · ${round.label.toUpperCase()}`}` : "MK26"}
              </span>
            )}
          </div>
          {/* The finale has its own, bigger total. */}
          <div className={`flex shrink-0 items-center gap-4 whitespace-nowrap ${ending && !beforeNight(board.event.status) ? "invisible" : ""}`}>
            <span className="rounded bg-bg px-2 py-1 font-display text-lg italic text-gold">FOR CHARITY</span>
            <span className="font-display text-3xl">{euro(board.event.charityCents)}</span>
            <div className="h-4 w-40 rounded-full bg-bg p-[3px]" role="img" aria-label={`${Math.round(pct)}% of target`}>
              <div className="h-full rounded-full bg-pink" style={{ width: `${pct}%` }} />
            </div>
            <span className="text-lg font-extrabold">of {euro(board.event.targetCents, { whole: true })}</span>
          </div>
        </header>

        {board.timeTrial.open && board.timeTrial.races > 0 ? (
          <TvSuddenDeath board={board} tick={i} qr={qr} shortUrl={shortUrl} />
        ) : board.timeTrial.open ? (
          <TvTimeTrial board={board} qr={qr} shortUrl={shortUrl} />
        ) : beforeNight(board.event.status) ? (
          <TvPreRace board={board} tick={i} qr={qr} shortUrl={shortUrl} />
        ) : (
        <main
          className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] gap-5 px-9 py-3 transition-[grid-template-columns] duration-700 ease-in-out"
          style={{ gridTemplateColumns: `minmax(0, 1fr) ${heat ? 300 : ending ? 330 : 236}px` }}
        >
          {/* All screens sit side by side; the track slides to the current one. */}
          <section className="min-w-0 overflow-hidden">
            <div
              className="flex h-full transition-transform duration-700 ease-in-out"
              style={{ transform: `translateX(-${avail.indexOf(screen) * 100}%)` }}
            >
              {avail.map((s) => {
                const h = board.heats.find((x) => x.wiiSlot === s);
                return (
                  <div key={s} className="h-full w-full shrink-0 overflow-hidden pr-1" aria-hidden={s !== screen}>
                    {h ? <TvHeat heat={h} board={board} />
                      : s === "FINALE" ? <TvFinale board={board} />
                      : s === "MATCHUPS" ? matchups && <TvMatchups {...matchups} board={board} />
                      : s === "COMMENTS" ? <TvComments items={comments?.items ?? []} on={s === screen} />
                      : <TvBracket board={board} />}
                  </div>
                );
              })}
            </div>
          </section>
          {ending ? (
            <aside className="flex min-h-0 flex-col gap-4">
              <div className="shrink-0 rounded-2xl bg-pink px-4 py-3 text-center text-bg">
                <div className="text-lg font-extrabold tracking-[0.1em]">RAISED FOR CHARITY</div>
                <div className="font-display text-6xl leading-tight">{euro(board.event.charityCents)}</div>
                <div className="text-lg font-extrabold">of {euro(board.event.targetCents, { whole: true })}</div>
              </div>
              {board.champion ? <TvRankings board={board} /> : <TvLeaders board={board} count={7} big />}
            </aside>
          ) : !heat ? (
            <aside className="flex min-h-0 flex-col justify-between gap-3">
              <TvLeaders board={board} count={8} />
              <TvScan qr={qr} shortUrl={shortUrl} />
            </aside>
          ) : (
          <aside className="flex min-h-0 flex-col gap-3">
            <WiiMini board={board} slot={screen === "WII1" ? "WII2" : "WII1"} />
            <UpNext board={board} count={1} big />
            <TvBets board={board} />
            <TvScan qr={qr} shortUrl={shortUrl} text="SCAN TO JOIN" note="€25 Signup Fee - €15 to charity, €10 to bet with!" />
          </aside>
          )}
        </main>
        )}

        <footer className="flex h-14 shrink-0 items-center overflow-hidden bg-gold text-bg">
          <span className="z-10 h-full shrink-0 bg-bg px-4 py-3 font-display text-lg italic text-gold">LIVE</span>
          <TvTicker items={board.ticker} />
        </footer>
      </div>
    </div>
  );
}

/** Small panel for a Wii that isn't the main screen: who's on it, and Up next / Live / Complete. */
function WiiMini({ board, slot }: { board: PublicState; slot: "WII1" | "WII2" }) {
  const h = board.heats.find((x) => x.wiiSlot === slot);
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const status = !h
    ? ["IDLE", "bg-line text-muted"]
    : h.state === "OPEN"
      ? [inFinal(board) ? "BETS OPEN" : "UP NEXT", "bg-cyan text-bg"]
      : h.state === "LOCKED"
        ? ["● LIVE", "bg-pink text-bg animate-pulse"]
        : h.state === "TENTATIVE"
          ? ["COMPLETE · TENTATIVE", "bg-gold text-bg"]
          : ["COMPLETE", "bg-go text-bg"];
  if (!h && inFinal(board)) return null; // nothing else is coming
  const ids = h?.result ? h.result.order : h?.racers.map((r) => r.id) ?? [];
  return (
    <div className="rounded-2xl border-2 border-line bg-panel p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <span className="truncate font-display text-lg italic text-gold">
          {board.event.wiiNames[slot].toUpperCase()}
          {h ? ` · ${h.label.toUpperCase()}` : ""}
        </span>
        <span className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-extrabold tracking-wider ${status[1]}`}>{status[0]}</span>
      </div>
      {h ? (
        <div className="flex flex-col gap-0.5">
          {h.track && <div className="truncate text-[15px] font-extrabold text-cyan">{h.track}</div>}
          {ids.map((id, i) => (
            <div key={id} className="flex items-center gap-2 text-[15px]">
              {h.result && <span className={`w-5 text-center font-display ${rankColor[i] ?? "text-muted"}`}>{i + 1}</span>}
              <Avatar user={racer(id)} size={22} />
              <span className={`truncate font-bold ${h.result && i >= h.through ? "text-muted" : ""}`}>{racer(id)?.name}</span>
              {h.suddenDeath && !h.result && !h.noBets && <span className="ml-auto shrink-0 font-display text-gold">{h.racers.find((r) => r.id === id)?.lines.WIN.odds}</span>}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted">Nothing on {board.event.wiiNames[slot]}.</p>
      )}
    </div>
  );
}

function TvState({ state, lockedBy }: { state: string; lockedBy: string | null }) {
  const m: Record<string, [string, string]> = {
    OPEN: ["BETS OPEN", "text-go"],
    LOCKED: ["🔒 LOCKED", "text-orange"],
    TENTATIVE: ["TENTATIVE RESULT", "text-gold"],
    APPROVED: ["FINAL RESULT", "text-cyan"],
  };
  const [l, c] = m[state] ?? [state, "text-muted"];
  return (
    <span className={`shrink-0 whitespace-nowrap text-xl font-extrabold leading-none tracking-wider ${c}`}>
      {l}
      {/* Under it, so a long name never pushes the heading onto a second line. */}
      {state === "LOCKED" && lockedBy && <span className="mt-1 block text-xs leading-none">BY {lockedBy.toUpperCase()}</span>}
    </span>
  );
}

function TvHeat({ heat, board }: { heat: PublicState["heats"][number]; board: PublicState }) {
  const { data: profiles } = useRacers();
  const user = (id: string) => board.racers.find((u) => u.id === id);
  if (heat.result) {
    const r = heat.result;
    return (
      <div className="flex h-full gap-6">
        <div className="flex flex-1 flex-col gap-2">
          {!r.approved && <div className="rounded-lg bg-gold py-1 text-center font-display text-xl italic tracking-widest text-bg">TENTATIVE</div>}
          {r.order.map((id, i) => (
            <div key={id} className="grid grid-cols-[60px_52px_1fr] items-center gap-3 rounded-2xl bg-card px-3 py-2">
              <span className={`text-center font-display text-4xl italic ${rankColor[i]}`}>{i + 1}</span>
              <Avatar user={user(id)} size={52} />
              <span className="text-3xl font-extrabold">{user(id)?.name}</span>
            </div>
          ))}
          <p className="text-base text-muted">Submitted by {r.submittedBy}{r.approvedBy ? ` · approved by ${r.approvedBy}` : ""}</p>
        </div>
        <div className="flex w-[340px] flex-col gap-2 rounded-2xl border-2 border-line bg-panel p-4">
          <h2 className="text-[15px] font-extrabold tracking-[0.12em] text-cyan">{r.approved ? "WINNERS" : "TENTATIVE PAYOUTS"}</h2>
          {r.payouts.slice(0, 8).map((p) => (
            <div key={p.betId} className="flex justify-between text-lg">
              <span className="truncate font-bold">{p.userName} · {lineLabel(p.line as "WIN", heat.label)} {p.racerName}</span>
              <span className="font-display text-go">{euro(p.payoutCents)}</span>
            </div>
          ))}
          {r.payouts.length === 0 && <p className="text-muted">No winning bets. The house keeps it for charity!</p>}
          <p className="mt-auto text-sm text-muted">House result to charity: {euro(r.houseCents)}</p>
        </div>
      </div>
    );
  }
  const sorted = byOdds(heat.racers);
  const race = (profiles ?? []).filter((p) => heat.racers.some((r) => r.id === p.id));
  const one = heat.through === 1; // only the winner goes through
  const final = heat.label === "Final";
  const name = (line: "WIN" | "PROGRESS" | "ELIMINATED") => lineLabel(line, heat.label);
  const cols = one ? "grid-cols-[64px_minmax(0,1fr)_76px_76px_312px]" : "grid-cols-[64px_minmax(0,1fr)_74px_88px_74px_292px]";
  return (
    <div className="flex h-full flex-col gap-2">
      {heat.suddenDeath && <p className="font-display text-xl italic text-orange">{heat.track && <span className="text-cyan">{heat.track.toUpperCase()} · </span>}{one ? "THE WINNER GOES" : "THE TOP 2 GO"} INTO ROUND 1. EVERYONE ELSE IS OUT.</p>}
      <div className={`grid ${cols} gap-3 px-3 text-xs font-extrabold tracking-wider text-muted`}>
        <span /><span className="text-cyan">THE FIELD</span>
        <span className="text-center">{final ? name("WIN") : "WIN"}</span>{!one && <span className="text-center">{final ? name("PROGRESS") : "PROGRESS"}</span>}<span className="text-center">{final ? name("ELIMINATED") : "ELIM."}</span><span className="flex justify-between"><span className="pl-8">KART IQ OVER TIME</span><span className="w-[72px] text-center">NOW</span></span>
      </div>
      {sorted.map((r, i) => (
        <Fragment key={r.id}>
          {i === heat.through && !final && (
            <div className="flex shrink-0 items-center gap-3 px-1">
              <div className="flex-1 border-t-4 border-dashed border-gold" />
              <span className="text-sm font-extrabold tracking-[0.14em] text-gold">{one ? "WINNER GOES THROUGH" : "TOP 2 PROGRESS"}</span>
              <div className="flex-1 border-t-4 border-dashed border-gold" />
            </div>
          )}
          <div className={`grid max-h-40 min-h-0 flex-1 grid-rows-[minmax(0,1fr)] ${cols} items-center gap-3 rounded-2xl bg-card px-3 py-1.5`}>
            <Avatar user={user(r.id)} size={64} color={racerColor(heat, r.id)} />
            <span className="flex min-w-0 flex-col">
              <span className={`truncate font-extrabold ${(user(r.id)?.name.length ?? 0) > 12 ? "text-2xl" : "text-3xl"}`}>{user(r.id)?.name}</span>
              <span className="whitespace-nowrap text-lg font-extrabold">
                <span className="text-go">{euro(r.plusCents, { sign: true, whole: true })}</span> <span className="text-dim">·</span>{" "}
                <span className="text-orange">−{euro(r.minusCents, { whole: true })}</span>
              </span>
            </span>
            <span className="text-center font-display text-2xl text-gold">{r.lines.WIN.odds}</span>
            {!one && <span className="text-center font-display text-2xl text-go">{r.lines.PROGRESS.odds}</span>}
            <span className="text-center font-display text-2xl text-hot">{r.lines.ELIMINATED.odds}</span>
            <TvIqRow racer={race.find((p) => p.id === r.id)} race={race} />
          </div>
        </Fragment>
      ))}
      <p className="shrink-0 text-sm text-muted">Under each name: money on {name("WIN")}{one ? "" : ` or ${name("PROGRESS")}`} (+) and {name("ELIMINATED")} (−). Odds for €5, after the 5% charity fee. Hollow dot: didn&apos;t race.</p>
    </div>
  );
}

function TvScan({ qr, shortUrl, text = "SCAN TO BET", note }: { qr: string | null; shortUrl: string; text?: string; note?: string }) {
  return (
    <div className="flex shrink-0 items-center gap-3 rounded-2xl bg-ink p-2.5 text-bg">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {qr && <img src={qr} alt="QR code to join" width={76} height={76} />}
      <div className="flex min-w-0 flex-col">
        <span className="font-display text-lg italic leading-tight">{text}</span>
        <span className="text-[13px] font-bold">{shortUrl}</span>
        {note && <span className="text-xs leading-tight text-[#4A4870]">{note}</span>}
      </div>
    </div>
  );
}

/**
 * Sudden death is out: its races fill the screen, cycling through the ones on a Wii like heats do.
 * The other races and the times around the cut-off go down the side.
 */
function TvSuddenDeath({ board, tick, qr, shortUrl }: { board: PublicState; tick: number; qr: string | null; shortUrl: string }) {
  const t = board.timeTrial;
  const races = board.heats.filter((h) => h.suddenDeath);
  const onWii = (["WII1", "WII2"] as const).flatMap((s) => races.filter((h) => h.wiiSlot === s));
  // All raced and cleared off the Wiis: keep showing the results until Round 1 is out.
  const cycle = onWii.length ? onWii : races;
  const at = tick % cycle.length;
  const waiting = board.upNext.map((id) => races.find((h) => h.id === id)).filter((h) => !!h);
  const side = [...onWii.filter((h) => h !== cycle[at]), ...waiting].slice(0, 3);
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const racing = (id: string) => races.some((h) => h.racers.some((r) => r.id === id));
  const timed = t.rows.map((r, i) => ({ ...r, place: i + 1 })).filter((r) => r.ms !== null);
  // As many as fit: everyone in sudden death, then the slowest of those already through.
  const room = 15 - 3 * side.length;
  const inIt = timed.filter((r) => racing(r.racerId)).slice(0, room - 2);
  const safe = timed.filter((r) => !racing(r.racerId)).slice(-(room - inIt.length));
  const shown = [...safe, ...inIt];
  const color = { THROUGH: "text-go", SUDDEN_DEATH: "text-orange", OUT: "text-dim line-through" };
  return (
    <main className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)] grid-cols-[minmax(0,1fr)_270px] gap-6 px-9 py-4">
      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-end justify-between gap-6">
          <h1 className="pb-1 pr-2 font-display text-5xl italic leading-none text-gold [text-shadow:4px_4px_0_#FF3D8B]">SUDDEN DEATH</h1>
          <div className="shrink-0 pb-1 text-right text-xl font-extrabold text-orange">
            {t.cut.suddenDeath} RACING FOR THE LAST {t.cut.places === 1 ? "PLACE" : `${t.cut.places} PLACES`} IN ROUND 1
          </div>
        </div>
        <div className="min-h-0 flex-1 overflow-hidden">
          <div className="flex h-full transition-transform duration-700 ease-in-out" style={{ transform: `translateX(-${at * 100}%)` }}>
            {cycle.map((h, k) => (
              <div key={h.id} className="h-full w-full shrink-0" aria-hidden={k !== at}><TvSdRace heat={h} board={board} /></div>
            ))}
          </div>
        </div>
      </section>
      <aside className="flex min-h-0 flex-col gap-3">
        {side.length > 0 && (
          <div className="flex shrink-0 flex-col gap-1.5">
            {side.map((h) => {
              const wii = h.wiiSlot === "WII1" || h.wiiSlot === "WII2" ? board.event.wiiNames[h.wiiSlot] : null;
              return (
                <div key={h.id} className="rounded-xl bg-card px-3 py-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-display text-[15px] text-gold">{h.label.toUpperCase()}</span>
                    <span className="max-w-[45%] shrink-0 truncate text-[11px] font-extrabold tracking-wider text-cyan">{wii ? wii.toUpperCase() : "UP NEXT"}</span>
                  </div>
                  <p className="line-clamp-2 text-[13px] font-bold leading-tight text-muted">{h.racers.map((r) => racer(r.id)?.name).join(" · ")}</p>
                </div>
              );
            })}
          </div>
        )}
        <div className="min-h-0 overflow-hidden rounded-2xl border-2 border-line bg-panel px-3 py-2">
          <h2 className="mb-1 text-[13px] font-extrabold tracking-[0.12em] text-cyan">TIME TRIAL TIMES</h2>
          {shown.map((r, i) => (
            <div key={r.racerId}>
              {i === safe.length && i > 0 && <div className="my-0.5 border-t-2 border-dashed border-orange" />}
              <div className="flex items-center gap-2 text-[15px] font-bold leading-[1.45]">
                <span className="w-5 shrink-0 text-right font-display text-xs italic text-muted">{r.place}</span>
                <span className={`min-w-0 flex-1 truncate ${r.status ? color[r.status] : ""}`}>{racer(r.racerId)?.name}</span>
                <span className="shrink-0 tabular-nums text-cyan">{formatTime(r.ms!)}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-auto"><TvScan qr={qr} shortUrl={shortUrl} /></div>
      </aside>
    </main>
  );
}

function TvSdRace({ heat: h, board }: { heat: PublicState["heats"][number]; board: PublicState }) {
  const { data: profiles } = useRacers();
  const race = (profiles ?? []).filter((p) => h.racers.some((r) => r.id === p.id));
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const wii = h.wiiSlot === "WII1" || h.wiiSlot === "WII2" ? board.event.wiiNames[h.wiiSlot] : null;
  const live = h.state === "LOCKED";
  const [status, cls] = h.state === "OPEN"
    ? h.noBets ? ["UP NEXT", "bg-cyan text-bg"] : ["BETS OPEN", "bg-go text-bg"]
    : live ? ["● LIVE", "bg-pink text-bg animate-pulse"]
    : h.state === "TENTATIVE" ? ["TENTATIVE", "bg-gold text-bg"] : ["FINAL", "bg-cyan text-bg"];
  const lines = h.noBets ? [] : h.through === 1 ? (["WIN", "ELIMINATED"] as const) : (["WIN", "PROGRESS", "ELIMINATED"] as const);
  const tone = { WIN: "text-gold", PROGRESS: "text-go", ELIMINATED: "text-hot" };
  const order = h.result ? h.result.order : h.racers.slice().sort((a, b) => a.lines.WIN.pays5Cents - b.lines.WIN.pays5Cents).map((r) => r.id);
  return (
    <div className={`flex h-full flex-col overflow-hidden rounded-2xl border-4 bg-panel ${h.result ? "p-5" : "px-5 py-3"} ${live ? "border-pink" : "border-orange"}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="truncate pr-1 font-display text-3xl italic leading-tight text-gold">{(h.track || h.label).toUpperCase()}</h2>
          <p className="truncate text-base font-extrabold text-orange">
            {h.track && h.label !== "Sudden death" ? `${h.label.toUpperCase()} · ` : ""}{wii ? `${wii.toUpperCase()} · ` : ""}{h.through === 1 ? "WINNER GOES THROUGH" : "TOP 2 GO THROUGH"}
          </p>
        </div>
        <span className={`shrink-0 rounded-md px-2 py-0.5 font-extrabold tracking-wider text-lg ${cls}`}>{status}</span>
      </div>
      {!h.result && (
        <div className="flex justify-end gap-2 text-[11px] font-extrabold tracking-wider text-muted">
          {lines.map((l) => <span key={l} className="w-20 text-center">{l === "ELIMINATED" ? "ELIM." : l === "PROGRESS" ? "TOP 2" : "WIN"}</span>)}
          <span className="flex w-[300px] justify-between"><span className="pl-8">KART IQ OVER TIME</span><span className="w-[72px] text-center">NOW</span></span>
        </div>
      )}
      <div className={`flex min-h-0 flex-1 flex-col justify-around ${h.result ? "" : "gap-1"}`}>
        {order.map((id, i) => {
          const through = i < h.through;
          return (
            <div key={id} className={`flex min-w-0 items-center gap-3 ${h.result ? "" : "min-h-0 flex-1"}`}>
              {h.result && <span className={`w-8 shrink-0 text-center font-display text-4xl italic ${rankColor[i]}`}>{i + 1}</span>}
              <Avatar user={racer(id)} size={h.result ? 60 : 52} />
              <span className={`min-w-0 flex-1 truncate ${h.result ? "text-4xl" : "text-3xl"} font-extrabold ${h.result && !through ? "text-muted" : ""}`}>{racer(id)?.name}</span>
              {h.result ? (
                <span className={`shrink-0 font-display text-3xl ${through ? "text-go" : "text-muted"}`}>{through ? "THROUGH" : "OUT"}</span>
              ) : (
                <span className="flex h-full shrink-0 items-center gap-2">
                  {lines.map((l) => <span key={l} className={`w-20 text-center font-display text-3xl ${tone[l]}`}>{h.racers.find((r) => r.id === id)?.lines[l].odds}</span>)}
                  <span className="h-full w-[300px]"><TvIqRow racer={race.find((p) => p.id === id)} race={race} /></span>
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Time trials: everyone's time, fastest first, and who's still to go. */
function TvTimeTrial({ board, qr, shortUrl }: { board: PublicState; qr: string | null; shortUrl: string }) {
  const t = board.timeTrial;
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const timed = t.rows.filter((r) => r.ms !== null);
  const waiting = t.rows.filter((r) => r.ms === null);
  const hot = t.open ? timed.filter((r) => t.hotseat.includes(r.racerId)) : [];
  const color = { THROUGH: "text-go", SUDDEN_DEATH: "text-orange", OUT: "text-dim line-through" };
  return (
    <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_300px] gap-6 px-9 py-4">
      <section className="flex min-w-0 flex-col gap-3">
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <div className="text-lg font-extrabold tracking-[0.14em] text-cyan">TIME TRIALS</div>
            <h1 className="truncate pb-1 pr-2 font-display text-4xl italic text-gold [text-shadow:4px_4px_0_#FF3D8B]">{(board.event.trialTrack || "Set your time").toUpperCase()}</h1>
          </div>
          {t.cut.races > 0 && (
            <div className="shrink-0 pb-1 text-right text-lg font-extrabold">
              <div className="text-go">FASTEST {t.cut.through} GO THROUGH</div>
              <div className="text-orange">{t.cut.suddenDeath} IN SUDDEN DEATH FOR {t.cut.places} {t.cut.places === 1 ? "PLACE" : "PLACES"}</div>
            </div>
          )}
        </div>
        {timed.length === 0 && <p className="text-2xl font-bold text-muted">No times yet. Who&apos;s first?</p>}
        <div className="grid min-h-0 flex-1 auto-cols-fr grid-flow-col gap-x-5" style={{ gridTemplateRows: `repeat(${Math.max(13, Math.ceil(timed.length / 3))}, minmax(0, 1fr))`, gridTemplateColumns: "repeat(3, minmax(0, 1fr))" }}>
          {timed.map((r, i) => (
            <div key={r.racerId} className={`flex min-w-0 items-center gap-2 border-b text-[17px] font-bold ${hot.includes(r) ? "border-hot/50 bg-hot/20" : "border-line"}`}>
              <span className="w-7 shrink-0 text-right font-display italic text-muted">{i + 1}</span>
              <span className={`min-w-0 flex-1 truncate ${hot.includes(r) ? "text-hot" : t.cut.races > 0 && r.status ? color[r.status] : ""}`}>{racer(r.racerId)?.name}</span>
              <span className="shrink-0 tabular-nums text-cyan">{formatTime(r.ms!)}</span>
            </div>
          ))}
        </div>
      </section>
      <aside className="flex min-h-0 flex-col gap-3">
        {hot.length > 0 ? (
          <>
            <div className="shrink-0 overflow-hidden rounded-2xl border-2 border-hot bg-hot/15">
              <div className="bg-hot px-4 py-2 text-bg">
                <h2 className="font-display text-3xl italic leading-tight">🔥 HOTSEAT!</h2>
                <p className="text-sm font-extrabold leading-tight">{hotseatText(t)}</p>
              </div>
              <div className="px-4 py-1.5">
                {hot.slice(-14).map((r) => (
                  <div key={r.racerId} className={`flex items-center gap-2 font-bold ${hot.length > 7 ? "text-base leading-snug" : "text-lg"}`}>
                    <span className="min-w-0 flex-1 truncate">{racer(r.racerId)?.name}</span>
                    <span className="shrink-0 tabular-nums">{formatTime(r.ms!)}</span>
                  </div>
                ))}
              </div>
            </div>
            {waiting.length > 0 && (
              <div className="min-h-0 overflow-hidden rounded-2xl border-2 border-pink bg-panel px-4 py-1">
                <h2 className="font-display text-lg italic text-pink">NO TIME YET ({waiting.length})</h2>
                <p className="line-clamp-3 font-bold leading-tight">{waiting.map((r) => racer(r.racerId)?.name).join(", ")}</p>
              </div>
            )}
          </>
        ) : waiting.length > 0 && (
          <div className="min-h-0 overflow-hidden rounded-2xl border-2 border-pink bg-panel p-4">
            <h2 className="mb-2 font-display text-xl italic text-pink">NO TIME YET ({waiting.length})</h2>
            {waiting.slice(0, 10).map((r) => <div key={r.racerId} className="truncate text-lg font-bold">{racer(r.racerId)?.name}</div>)}
            {waiting.length > 10 && <div className="text-lg font-bold text-muted">and {waiting.length - 10} more</div>}
          </div>
        )}
        <div className="mt-auto"><TvScan qr={qr} shortUrl={shortUrl} text="SCAN TO JOIN" /></div>
      </aside>
    </main>
  );
}

/** Pre-event: "Starts soon" and a racer's profile take turns, a different racer each time. */
function TvPreRace({ board, tick, qr, shortUrl }: { board: PublicState; tick: number; qr: string | null; shortUrl: string }) {
  const racers = board.racers.filter((r) => r.racing);
  const { data: profiles } = useRacers();
  const inIt = profiles?.filter((p) => p.racing) ?? [];
  const star = useSpotlight(inIt.map((p) => p.id), Math.floor(tick / 2));
  const spot = tick % 2 === 1 ? inIt.find((p) => p.id === star) : undefined;
  if (spot) return <TvSpotlight racer={spot} scan={<TvScan qr={qr} shortUrl={shortUrl} text="SCAN TO JOIN" />} />;
  const joined = board.users.filter((u) => u.status === "APPROVED").length;
  return (
    <main className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_380px] gap-8 px-9 py-5">
      <section className="flex min-w-0 flex-col gap-4">
        <div>
          <div className="text-xl font-extrabold tracking-[0.14em] text-cyan">PRE-EVENT</div>
          <h1 className="font-display text-6xl italic leading-none text-gold [text-shadow:5px_5px_0_#FF3D8B]">STARTS SOON</h1>
          <p className="mt-2 text-2xl font-bold">{BETTING_OPENS}</p>
        </div>
        <div className="text-[15px] font-extrabold tracking-[0.12em] text-cyan">
          ON THE GRID · {racers.length} RACERS · {joined} IN
        </div>
        <div className="grid min-h-0 grid-cols-4 content-start gap-1.5 overflow-hidden">
          {racers.slice(0, 32).map((u) => (
            <div key={u.id} className="flex items-center gap-2 rounded-xl bg-card px-2 py-1">
              <Avatar user={u} size={26} />
              <span className="truncate text-base font-bold">{u.name}</span>
            </div>
          ))}
        </div>
      </section>
      <aside className="flex flex-col items-center justify-center gap-4 rounded-3xl bg-ink p-6 text-bg">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {qr && <img src={qr} alt="QR code to join" width={260} height={260} />}
        <span className="font-display text-4xl italic">SCAN TO JOIN</span>
        <span className="text-xl font-bold">{shortUrl}</span>
        <span className="text-center text-base text-[#4A4870]">€25 Signup Fee - €15 to charity, €10 to bet with!</span>
      </aside>
    </main>
  );
}
