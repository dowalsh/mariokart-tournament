import type { RaceSlot } from "@/lib/progression";

/** How someone got here: A1 is the winner of race A. `odd`: an admin put them in a different race from the bracket's. */
export function SlotCode({ code, odd, className = "text-[11px]" }: { code: string; odd?: boolean; className?: string }) {
  return <span className={`inline-block w-[1.9em] shrink-0 text-center font-display leading-none ${odd ? "text-orange" : "text-cyan"} ${className}`}>{code}</span>;
}

/** A race that isn't published yet: who's in it so far, and what the other places are waiting for. */
export function SlotRows({ race, name, className = "" }: { race: RaceSlot[]; name: (id: string) => string; className?: string }) {
  return race.map((s) => (
    <div key={s.code} className={`flex items-center gap-1.5 py-0.5 text-sm ${className}`}>
      <SlotCode code={s.code} />
      <span className={`min-w-0 flex-1 truncate ${s.racerId ? "font-bold text-ink" : "text-muted"}`}>{s.racerId ? name(s.racerId) : s.from}</span>
    </div>
  ));
}
