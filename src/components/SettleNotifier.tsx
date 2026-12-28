"use client";
import { useEffect, useRef, useState } from "react";
import { useBoard, useMe } from "@/lib/client";
import { euro, lineLabel } from "@/lib/format";
import { Sheet } from "./ui";
import { toast } from "./Toast";

// In-app notifications only (spec 7.1): a pop-up when a bet settles, and a
// "While you were away" summary when the app is reopened.
const KEY = "kart_seen_settled";

export function SettleNotifier() {
  const { data } = useMe();
  const { data: board } = useBoard();
  const first = useRef(true);
  const [away, setAway] = useState<{ text: string; won: boolean }[] | null>(null);
  useEffect(() => {
    const me = data?.me;
    if (!me || !board) return;
    const seen = new Set<string>(JSON.parse(localStorage.getItem(KEY) ?? "[]"));
    const settled = me.bets.filter((b) => b.status !== "OPEN");
    // A bet can settle, then be refunded when its round is cancelled: that's news again.
    const key = (b: (typeof settled)[number]) => (b.status === "REFUNDED" || b.status === "VOIDED" ? `${b.id}:refund` : b.id);
    const fresh = settled.filter((b) => !seen.has(key(b)));
    if (fresh.length) {
      const name = (id: string) => board.racers.find((u) => u.id === id)?.name ?? "?";
      const lines = fresh.map((b) => {
        const what = `${lineLabel(b.line, b.heatLabel)} ${name(b.racerId)} (${b.heatLabel})`;
        if (b.status === "WON") return { text: `Won ${euro(b.payoutCents)} on ${what}`, won: true };
        if (b.status === "LOST") return { text: `Lost ${euro(b.stakeCents)} on ${what}`, won: false };
        return { text: `${euro(b.stakeCents)} refunded on ${what}`, won: false };
      });
      if (first.current && fresh.length > 1) setAway(lines);
      else lines.forEach((l) => (l.won ? toast.ok(`🏁 ${l.text}`) : toast.info(l.text)));
    }
    // Also when a result is undone: its bets are open again, so settling them later is news.
    if (fresh.length || seen.size !== settled.length) localStorage.setItem(KEY, JSON.stringify(settled.map(key)));
    first.current = false;
  }, [data, board]);
  return (
    <Sheet open={!!away} onClose={() => setAway(null)} title="While you were away" back={false}>
      <ul className="mb-5 space-y-2">
        {away?.map((l, i) => (
          <li key={i} className={`rounded-xl bg-card px-3 py-2 font-bold ${l.won ? "text-go" : "text-muted"}`}>{l.text}</li>
        ))}
      </ul>
      <button className="btn-gold w-full" onClick={() => setAway(null)}>Nice one</button>
    </Sheet>
  );
}
