"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Loading } from "@/components/Btn";
import { HeatCard } from "@/components/HeatCard";
import { HeatSummary } from "@/components/HeatSummary";
import { Shell } from "@/components/Shell";
import { Empty } from "@/components/ui";
import { UpNext } from "@/components/UpNext";
import { beforeNight } from "@/lib/phase";
import { useBoard, useMe } from "@/lib/client";

type Tab = "WII1" | "WII2" | "ALL";

// The open tab lives in the URL (/?wii=2), so banners can link straight to a Wii.
// /?heat=<id> shows one heat, whatever state it's in: that's where the bracket links.
const WII_PARAM: Record<Tab, string> = { WII1: "1", WII2: "2", ALL: "all" };

export default function NowPage() {
  return (
    <Suspense fallback={<Shell><Loading /></Shell>}>
      <Now />
    </Suspense>
  );
}

function Now() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const params = useSearchParams();
  const param = params.get("wii");
  const heatParam = params.get("heat");
  const tab = (Object.keys(WII_PARAM) as Tab[]).find((t) => WII_PARAM[t] === param) ?? "WII1";
  const setTab = (t: Tab) => window.history.replaceState(null, "", `/?wii=${WII_PARAM[t]}`);
  // Races on the ALL tab start folded up; these are the ones tapped open.
  const [expanded, setExpanded] = useState<string[]>([]);
  if (!board) return <Shell><Loading /></Shell>;
  const wii = (slot: "WII1" | "WII2") => board.heats.find((h) => h.wiiSlot === slot);
  const open = board.heats.filter((h) => h.state !== "APPROVED");
  const shown = tab === "ALL" ? open : [wii(tab)].filter(Boolean);
  const picked = heatParam ? board.heats.find((h) => h.id === heatParam) : undefined;
  const notYet =
    board.event.status === "PRE_EVENT"
      ? "Sign-ups are open! Join, add your photo and check out the racers. The heats appear once Round 1 is drawn."
      : "Time trials are on! The heats appear once Round 1 is drawn.";
  const champ = board.champion && board.racers.find((u) => u.id === board.champion);

  return (
    <Shell>
      {champ && (
        <div className="m-3 rounded-2xl bg-gold p-4 text-center text-bg">
          <div className="label text-bg">CHAMPION</div>
          <div className="font-display text-3xl italic">🏆 {champ.name}</div>
        </div>
      )}
      <div role="tablist" className="grid grid-cols-3 gap-2 px-4 pt-2.5">
        {(["WII1", "WII2", "ALL"] as Tab[]).map((t) => {
          const h = t === "ALL" ? null : wii(t);
          const active = picked ? picked.wiiSlot === t : tab === t;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t)}
              className={`flex h-12 min-w-0 flex-col items-center justify-center px-1 leading-tight rounded-[10px] border-2 text-[13px] font-extrabold ${
                active ? "border-gold bg-cardhi text-ink" : "border-line bg-panel text-muted"
              }`}
            >
              <span className={`max-w-full truncate font-display ${active ? "text-gold" : ""}`}>{t === "ALL" ? "ALL" : board.event.wiiNames[t].toUpperCase()}</span>
              <span className="max-w-full truncate text-xs">{t === "ALL" ? `${open.length} open` : h ? h.label : "—"}</span>
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-4 py-3">
        {picked ? (
          <HeatCard key={picked.id} heat={picked} board={board} me={me} />
        ) : shown.length === 0 ? (
          <div className="px-4">
            <Empty>
              {tab === "ALL"
                ? board.heats.length === 0
                  ? beforeNight(board.event.status)
                    ? notYet
                    : "No heats yet. The admin publishes Round 1 soon."
                  : "No open heats right now."
                : beforeNight(board.event.status) && board.heats.length === 0
                  ? notYet
                  : `Nothing on ${board.event.wiiNames[tab]}. Waiting for the next round.`}
            </Empty>
          </div>
        ) : (
          shown.map((h) => {
            if (tab !== "ALL") return <HeatCard key={h!.id} heat={h!} board={board} me={me} />;
            if (!expanded.includes(h!.id))
              return <HeatSummary key={h!.id} heat={h!} board={board} myRacerId={me?.me?.user.racerId} onOpen={() => setExpanded((x) => [...x, h!.id])} />;
            return <HeatCard key={h!.id} heat={h!} board={board} me={me} onCollapse={() => setExpanded((x) => x.filter((id) => id !== h!.id))} />;
          })
        )}
      </div>
      {!picked && tab !== "ALL" && (
        <div className="px-4">
          <UpNext board={board} />
        </div>
      )}
    </Shell>
  );
}
