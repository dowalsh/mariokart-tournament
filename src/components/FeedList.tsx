"use client";
import { useState } from "react";
import { useFeed } from "@/lib/client";
import type { Feed } from "@/lib/feed";
import { euro, lineLabel, timeIE } from "@/lib/format";
import { Btn } from "./Btn";
import { quiet, run, StaffBox, useStaff } from "./Staff";
import { AvatarLink, NameLink, FoldArrow } from "./ui";

export type FeedItem = Feed["items"][number];

const OUTCOME: Record<string, [string, string]> = {
  OPEN: ["pays", "text-muted"],
  WON: ["won", "text-go"],
  LOST: ["lost", "text-dim"],
  VOIDED: ["voided", "text-orange"],
  REFUNDED: ["refunded", "text-orange"],
};

/** One bet as a post: who, what they said, and the bet under it. */
function Post({ item, showHeat }: { item: FeedItem; showHeat?: boolean }) {
  const { bet } = item;
  const { admin } = useStaff();
  const [tools, setTools] = useState(false);
  const canVoid = bet?.status === "OPEN";
  const [word, colour] = bet ? OUTCOME[bet.status] : ["", ""];
  return (
    <li className="flex gap-2.5">
      <AvatarLink user={item.user} size={34} />
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <NameLink user={item.user} className="truncate text-sm font-extrabold" />
          <span className="shrink-0 text-[11px] text-muted">{showHeat && bet ? `${bet.heatLabel} · ` : ""}{timeIE(item.at)}</span>
        </div>
        {item.text && <p className="mt-1 w-fit max-w-full break-words rounded-xl rounded-tl-none bg-cardhi px-3 py-2 text-[15px]">{item.text}</p>}
        {bet && (
          <p className="mt-1 text-[13px]">
            <b className="text-gold">{euro(bet.stakeCents, { whole: true })}</b> {lineLabel(bet.line, bet.heatLabel)} <NameLink user={{ id: bet.racerId, name: bet.racerName, userId: null }} className="font-bold" />{" "}
            <span className={colour}>· {word}{bet.status === "OPEN" || bet.status === "WON" ? ` ${euro(bet.payoutCents)}` : ""}</span>
          </p>
        )}
        {admin && (canVoid || item.text) && (
          <>
            <button type="button" aria-expanded={tools} onClick={() => setTools(!tools)} className="-ml-2 px-2 py-1.5 text-[11px] font-extrabold text-violet">ADMIN <FoldArrow open={tools} className="ml-0.5" /></button>
            {tools && (
              <StaffBox role="ADMIN">
                <div className="flex flex-wrap gap-2">
                  {canVoid && <Btn className="btn-staff h-9 text-sm" onClick={() => quiet(run("voidBet", { betId: item.id }, "Bet voided and refunded"))}>Void and refund bet</Btn>}
                  {item.text && <Btn className="btn-staff-ghost h-9 text-sm" onClick={() => quiet(run("deleteMessage", { betId: item.id }, "Message removed"))}>Delete message</Btn>}
                </div>
              </StaffBox>
            )}
          </>
        )}
      </div>
    </li>
  );
}

export function FeedList({ items }: { items: FeedItem[] }) {
  return <ul className="flex flex-col gap-4">{items.map((i) => <Post key={i.id} item={i} showHeat />)}</ul>;
}

const TAIL = 3;

/** A heat's bets and messages, oldest first like a chat. Shows the last few until opened up. */
export function HeatThread({ heatId }: { heatId: string }) {
  const { data } = useFeed({ heatId });
  const [open, setOpen] = useState(false);
  if (!data?.items.length) return null;
  const all = data.items.slice().reverse();
  const hidden = all.length - TAIL;
  return (
    <section aria-label="Bets and messages" className="mx-3 mt-3 rounded-xl bg-card p-3">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="label">BETS &amp; MESSAGES</h3>
        {hidden > 0 && (
          <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-m-2 p-2 text-xs font-bold text-cyan">
            {open ? "Show fewer" : `Show ${hidden} earlier`}
          </button>
        )}
      </div>
      <ul className="flex flex-col gap-3">{(open ? all : all.slice(-TAIL)).map((i) => <Post key={i.id} item={i} />)}</ul>
    </section>
  );
}
