"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";

const SPEED = 80; // pixels a second on the 1280-wide board, however many messages there are
const EMPTY = { id: "x", text: "📱 Scan the code to join the betting!", message: null };

type Item = { id: string; text: string; message: string | null };

/** One message: what happened, then what the bettor wrote with it, if anything. */
export const TickerText = ({ item }: { item: Item }) => <>{item.text}{item.message && <> 💬 <i>“{item.message}”</i></>}</>;

/**
 * The scrolling line. Messages join one at a time at the right edge: a new one goes next, otherwise it
 * works down the list again. So the speed never changes and nothing jumps when a bet comes in.
 */
export function TvTicker({ items }: { items: Item[] }) {
  const [shown, setShown] = useState<(Item & { key: number })[]>([]);
  const strip = useRef<HTMLDivElement>(null);
  const live = useRef({ items, shown, x: null as number | null, key: 0, seen: null as Set<string> | null, last: null as string | null, drawing: false });
  live.current.items = items;

  useEffect(() => {
    const s = live.current;
    const next = (): Item => {
      const list = s.items.length ? s.items : [EMPTY];
      s.seen ??= new Set(list.map((t) => t.id)); // what was there when the TV was switched on isn't news
      const fresh = list.filter((t) => !s.seen!.has(t.id));
      const pick = fresh.length ? fresh[fresh.length - 1] : list[(list.findIndex((t) => t.id === s.last) + 1) % list.length];
      s.seen.add(pick.id);
      if (!fresh.length) s.last = pick.id; // news doesn't lose our place in the list
      return pick;
    };
    let frame = 0;
    let then = performance.now();
    const step = (now: number) => {
      frame = requestAnimationFrame(step);
      const el = strip.current;
      const dt = Math.min(now - then, 100);
      then = now;
      if (!el || s.drawing) return;
      const room = el.parentElement!.offsetWidth;
      s.x = (s.x ?? 24) - (SPEED * dt) / 1000;
      let list = s.shown;
      let width = el.offsetWidth;
      const first = (el.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0;
      if (list.length && s.x + first < 0) {
        s.x += first;
        width -= first;
        list = list.slice(1);
      }
      if (s.x + width < room + 200) list = [...list, { ...next(), key: s.key++ }];
      if (list === s.shown) el.style.transform = `translateX(${s.x}px)`;
      else {
        s.shown = list;
        s.drawing = true;
        setShown(list);
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, []);

  // The list and its new position go on screen together, so nothing flickers.
  useLayoutEffect(() => {
    const s = live.current;
    s.drawing = false;
    if (s.x !== null) strip.current!.style.transform = `translateX(${s.x}px)`;
  }, [shown]);

  return (
    <div className="relative flex-1 overflow-hidden">
      <div ref={strip} className="flex w-max whitespace-nowrap text-xl font-extrabold">
        {/* A message an admin takes down goes from here too. */}
        {shown.map((t) => <span key={t.key} className="shrink-0 pr-12"><TickerText item={items.find((x) => x.id === t.id) ?? t} /></span>)}
      </div>
    </div>
  );
}
