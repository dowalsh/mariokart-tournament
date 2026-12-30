"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { Loading } from "@/components/Btn";
import { HeatCard } from "@/components/HeatCard";
import { HeatSummary } from "@/components/HeatSummary";
import { CustomRace, NowRacing, QueueEditor } from "@/components/admin/Races";
import { Btn } from "@/components/Btn";
import { usePostSeason } from "@/components/Mode";
import { PostHome } from "@/components/PostHome";
import { Shell } from "@/components/Shell";
import { quiet, run, StaffBox, useAdminData } from "@/components/Staff";
import { Confirm, Empty, Sheet } from "@/components/ui";
import { UpNext } from "@/components/UpNext";
import { ExampleRace } from "@/components/ExampleRace";
import { Welcome } from "@/components/Welcome";
import { beforeNight, inFinal } from "@/lib/phase";
import { useBoard, useMe } from "@/lib/client";
import type { PublicState } from "@/lib/state";
import { WIIS, type Wii } from "@/lib/wii";

type Tab = Wii | "ALL";
type Heat = PublicState["heats"][number];

// A Wii has a tab only while there's a race on it.
// The open tab lives in the URL (/?wii=2), so banners can link straight to a Wii.
// /?heat=<id> shows one heat: that's where the bracket links. A finished one opens under Past on the ALL tab.
const WII_PARAM: Record<Tab, string> = { WII1: "1", WII2: "2", WII3: "3", ALL: "all" };

export default function NowPage() {
  return (
    <Suspense fallback={<Shell><Loading /></Shell>}>
      <Now />
    </Suspense>
  );
}

function Now() {
  const post = usePostSeason();
  const params = useSearchParams();
  // Links to this year's races (/?heat= and /?wii=) still work in post-season. Without one, it's the front page.
  if (post && !params.get("heat") && !params.get("wii")) return <Shell home><PostHome /></Shell>;
  return <Races post={!!post} />;
}

function Races({ post }: { post: boolean }) {
  const { data: board } = useBoard();
  const { data: me } = useMe();
  const params = useSearchParams();
  const param = params.get("wii");
  const heatParam = params.get("heat");
  const setTab = (t: Tab) => window.history.replaceState(null, "", `/?wii=${WII_PARAM[t]}`);
  const linked = heatParam ? board?.heats.find((h) => h.id === heatParam) : undefined;
  const linkedPast = linked?.state === "APPROVED" ? linked.id : null;
  const picked = linkedPast ? undefined : linked;
  const tabs: Tab[] = [...WIIS.filter((s) => board?.heats.some((h) => h.wiiSlot === s)), "ALL"];
  // A tab that has gone, such as a custom race that's over, falls back to the first one.
  const tab = linkedPast ? "ALL" : tabs.find((t) => WII_PARAM[t] === param) ?? tabs[0];
  // Races on the ALL tab start folded up, except a finished one you followed a link to.
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  useEffect(() => { if (linkedPast) document.getElementById(`race-${linkedPast}`)?.scrollIntoView(); }, [linkedPast]);
  if (!board) return <Shell><Loading /></Shell>;
  const wii = (slot: Wii) => board.heats.find((h) => h.wiiSlot === slot);
  const open = board.heats.filter((h) => h.state !== "APPROVED");
  const shown = tab === "ALL" ? open : [wii(tab)].filter(Boolean);
  const ranAt = (h: Heat) => +new Date(h.lockedAt ?? h.result?.submittedAt ?? 0);
  const past = board.heats.filter((h) => h.state === "APPROVED").sort((a, b) => ranAt(b) - ranAt(a));
  const fold = (h: Heat) => {
    const isOpen = toggled[h.id] ?? h.id === linkedPast;
    return (
      <div key={h.id} id={`race-${h.id}`} className={`flex scroll-mt-20 flex-col ${isOpen ? "rounded-2xl bg-panel/60" : ""}`}>
        <HeatSummary heat={h} board={board} myRacerId={me?.me?.user.racerId} open={isOpen} onToggle={() => setToggled((x) => ({ ...x, [h.id]: !isOpen }))} />
        {isOpen && <HeatCard bare heat={h} board={board} me={me} />}
      </div>
    );
  };
  const champ = board.champion && board.racers.find((u) => u.id === board.champion);

  if (board.event.status === "PRE_EVENT" && board.heats.length === 0)
    return (
      <Shell>
        <Welcome board={board} me={me} />
        <div className="mt-6"><ExampleRace feeBps={board.event.feeBps} /></div>
        <RaceControls board={board} />
      </Shell>
    );

  return (
    <Shell>
      {champ && (
        <div className="m-3 rounded-2xl bg-medal p-4 text-center text-bg">
          <div className="label text-bg">CHAMPION</div>
          <div className="font-display text-3xl italic">🏆 {champ.name}</div>
        </div>
      )}
      {board.heats.length > 0 && !post && <div role="tablist" className="grid gap-2 px-4 pt-2" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t) => {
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
      </div>}
      <div className="flex flex-col gap-4 py-2">
        {picked ? (
          <HeatCard key={picked.id} heat={picked} board={board} me={me} />
        ) : shown.length === 0 ? post && past.length > 0 ? null : (
          <div className="px-4">
            <Empty>
              {board.heats.length === 0
                ? beforeNight(board.event.status)
                  ? "Time trials are on! The heats appear once Round 1 is drawn."
                  : "No heats yet. The admin publishes Round 1 soon."
                : `No open heats right now.${inFinal(board) ? "" : " Waiting for the next round."}`}
            </Empty>
          </div>
        ) : (
          shown.map((h) => (tab === "ALL" ? fold(h!) : <HeatCard key={h!.id} heat={h!} board={board} me={me} />))
        )}
        {!picked && tab === "ALL" && past.length > 0 && (
          <>
            <h2 className="label px-4 pt-3">{post ? "RACES" : "PAST"} ({past.length})</h2>
            {past.map(fold)}
          </>
        )}
      </div>
      {!picked && tab !== "ALL" && (
        <div className="px-4">
          <UpNext board={board} />
        </div>
      )}
      {!post && <RaceControls board={board} />}
    </Shell>
  );
}

/** Admins: what's on each Wii, the queue, a custom race and the freeze button, without leaving the races. */
function RaceControls({ board }: { board: PublicState }) {
  const { data: admin } = useAdminData();
  const [custom, setCustom] = useState(false);
  const [freeze, setFreeze] = useState(false);
  if (!admin) return null;
  return (
    <StaffBox role="ADMIN" title="Race controls" fold className="mx-4 mt-4">
      <h3 className="label mb-2">NOW RACING</h3>
      <NowRacing board={board} />
      {(!inFinal(board) || board.upNext.length > 0) && (
        <>
          <h3 className="label mb-2 mt-5">{inFinal(board) ? "WAITING FOR A WII" : "UP NEXT"}</h3>
          <QueueEditor board={board} />
        </>
      )}
      <div className={`mt-5 grid gap-2 ${beforeNight(board.event.status) ? "" : "grid-cols-2"}`}>
        {!beforeNight(board.event.status) && <Btn className="btn-staff px-2 text-sm" onClick={() => setCustom(true)}>Custom race</Btn>}
        <Btn className="btn-pink px-2 text-sm" onClick={() => setFreeze(true)}>Freeze betting</Btn>
      </div>
      <Sheet open={custom} onClose={() => setCustom(false)} title="Custom race">
        <CustomRace data={admin} board={board} onDone={() => setCustom(false)} />
      </Sheet>
      <Confirm open={freeze} title="Freeze all betting?" body="Locks every open heat at once." confirmLabel="Freeze" onClose={() => setFreeze(false)} onConfirm={() => quiet(run("freezeAll", {}, "All heats locked").then(() => setFreeze(false)))} />
    </StaffBox>
  );
}
