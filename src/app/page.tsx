"use client";
import { useState } from "react";
import { HeatCard } from "@/components/HeatCard";
import { Shell } from "@/components/Shell";
import { Empty } from "@/components/ui";
import { useBoard, useMe } from "@/lib/client";

type Tab = "WII1" | "WII2" | "ALL";

export default function NowPage() {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const [tab, setTab] = useState<Tab>("WII1");
  if (!board) return <Shell><p className="p-6 text-muted">Loading…</p></Shell>;
  const wii = (slot: "WII1" | "WII2") => board.heats.find((h) => h.wiiSlot === slot);
  const open = board.heats.filter((h) => h.state !== "APPROVED");
  const upNext = board.heats.filter((h) => h.wiiSlot === "UP_NEXT").sort((a, b) => a.wiiOrder - b.wiiOrder);
  const shown = tab === "ALL" ? open : [wii(tab)].filter(Boolean);
  const champ = board.champion && board.users.find((u) => u.id === board.champion);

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
          const active = tab === t;
          return (
            <button
              key={t}
              role="tab"
              aria-selected={active}
              onClick={() => setTab(t)}
              className={`flex h-11 items-center justify-center gap-1.5 rounded-[10px] border-2 text-[13px] font-extrabold ${
                active ? "border-gold bg-cardhi text-ink" : "border-line bg-panel text-muted"
              }`}
            >
              <span className={`font-display ${active ? "text-gold" : ""}`}>{t === "ALL" ? "ALL" : t === "WII1" ? "WII 1" : "WII 2"}</span>
              {t === "ALL" ? `${open.length} open` : h ? `Heat ${h.number}` : "—"}
            </button>
          );
        })}
      </div>
      <div className="flex flex-col gap-4 py-3">
        {shown.length === 0 ? (
          <div className="px-4">
            <Empty>
              {tab === "ALL"
                ? board.heats.length === 0
                  ? "No heats yet. The admin publishes Round 1 soon."
                  : "No open heats right now."
                : "Nothing on this Wii yet. Check All for open heats."}
            </Empty>
          </div>
        ) : (
          shown.map((h) => <HeatCard key={h!.id} heat={h!} board={board} me={me} />)
        )}
      </div>
      {upNext.length > 0 && (
        <div className="px-4">
          <div className="label mb-1">UP NEXT</div>
          <p className="text-sm text-muted">{upNext.map((h) => `Heat ${h.number}`).join(" · ")}</p>
        </div>
      )}
    </Shell>
  );
}
