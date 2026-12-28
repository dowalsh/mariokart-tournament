import { Avatar } from "@/components/ui";
import type { PastFact } from "@/lib/pastFacts";
import { racerColor } from "@/lib/racerColors";
import type { PublicState } from "@/lib/state";

type Heat = PublicState["heats"][number];
const SHOWN = 3; // what can be read from the sofa in one go

/**
 * Which race's matchups are up, and which of them. The races on the Wiis take turns, and a race with more
 * than fit moves on to the rest the next time it comes round. `turn` counts trips through the TV's screens.
 */
export function matchupsNow<H>(races: { heat: H; facts: PastFact[] }[], turn: number) {
  if (!races.length) return null;
  const { heat, facts } = races[turn % races.length];
  const page = Math.floor(turn / races.length) % Math.ceil(facts.length / SHOWN);
  return { heat, facts: facts.slice(page * SHOWN, (page + 1) * SHOWN) };
}

/** Matchup history for a race on a Wii: the two racers face each other, with what happened between them. */
export function TvMatchups({ heat, facts, board }: { heat: Heat; facts: PastFact[]; board: PublicState }) {
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  const face = (id: string) => (
    <div className="flex w-[150px] shrink-0 flex-col items-center gap-1.5">
      <Avatar user={racer(id)} size={104} color={racerColor(heat, id)} />
      <span className="max-w-full truncate text-lg font-extrabold leading-tight" style={{ color: racerColor(heat, id) }}>{racer(id)?.name}</span>
    </div>
  );
  return (
    <div className="flex h-full flex-col justify-center gap-3">
      {facts.map((f) => (
        <div key={f.id} className="flex max-h-[200px] min-h-0 flex-1 items-center gap-5 rounded-2xl bg-card px-4">
          {face(f.racerIds[0])}
          <div className="min-w-0 flex-1 text-center">
            {/* Some facts already say when. */}
            {!/\b20\d\d\b/.test(f.text) && <div className="mb-1 font-display text-xl text-muted">{f.when}</div>}
            <p className="line-clamp-3 text-balance text-[32px] font-extrabold leading-tight">
              {f.text.split(/(\{\d\})/).map((part, k) => {
                const id = f.racerIds[Number(/^\{(\d)\}$/.exec(part)?.[1])];
                return id ? <span key={k} style={{ color: racerColor(heat, id) }}>{racer(id)?.name}</span> : part;
              })}
            </p>
          </div>
          {face(f.racerIds[1])}
        </div>
      ))}
    </div>
  );
}
