import { useEffect, useRef, type ReactNode } from "react";

/**
 * A list that rolls up slowly and round again, since nobody can scroll the TV. Stays still if it all fits,
 * unless `always`: then a short list rolls off the top as it comes round again at the bottom.
 * `version` changes when the list does, which starts it from the top. Off screen (`on` false) it waits where it is.
 */
export function Roll({ children, version, speed, on = true, always = false }: { children: ReactNode; version: string | number; speed: number; on?: boolean; always?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const roll = useRef<HTMLDivElement>(null);
  const moving = useRef<Animation | null>(null);
  const showing = useRef(on);
  useEffect(() => {
    const list = roll.current?.firstElementChild as HTMLElement | undefined;
    if (!list || !box.current) return;
    if (always) list.style.minHeight = `${box.current.offsetHeight}px`;
    else if (list.offsetHeight <= box.current.offsetHeight) return;
    const copy = roll.current!.lastElementChild as HTMLElement;
    copy.style.display = "";
    const h = list.offsetHeight;
    const run = roll.current!.animate([{ transform: "translateY(0)" }, { transform: `translateY(-${h}px)` }], { duration: (h / speed) * 1000, iterations: Infinity });
    if (!showing.current) run.pause();
    moving.current = run;
    return () => {
      run.cancel();
      moving.current = null;
      copy.style.display = "none";
    };
  }, [version, speed, always]);
  useEffect(() => {
    showing.current = on;
    if (on) moving.current?.play();
    else moving.current?.pause();
  }, [on]);
  return (
    <div ref={box} className="min-h-0 flex-1 overflow-hidden">
      <div ref={roll}>
        <div className="pb-8">{children}</div>
        <div aria-hidden className="pb-8" style={{ display: "none" }}>{children}</div>
      </div>
    </div>
  );
}
