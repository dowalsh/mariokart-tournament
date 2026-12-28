import { formatTime } from "@/lib/timeTrial";

/** The expert staff ghost's time, as a dashed line across the time trial ranking. */
export function StaffTime({ ms, tv = false }: { ms: number; tv?: boolean }) {
  const dash = <span aria-hidden className="min-w-2 flex-1 border-t-[3px] border-dashed border-gold" />;
  return (
    <div className={`flex items-center gap-2 whitespace-nowrap font-extrabold text-gold ${tv ? "text-[15px]" : "py-2 text-xs"}`}>
      {dash}
      <span className={tv ? "" : "tracking-[0.08em]"}>EXPERT STAFF</span>
      <span className="tabular-nums">{formatTime(ms)}</span>
      {dash}
    </div>
  );
}
