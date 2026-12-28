import { Avatar } from "@/components/ui";
import type { PastFact } from "@/lib/pastFacts";
import type { PublicState } from "@/lib/state";

const SHOWN = 3; // what can be read from the sofa in one go

/**
 * Which race's facts are up, and which of them. The races on the Wiis take turns, and a race with more
 * than fit moves on to the rest the next time it comes round. `turn` counts trips through the TV's screens.
 */
export function factsNow<H>(races: { heat: H; facts: PastFact[] }[], turn: number) {
  if (!races.length) return null;
  const { heat, facts } = races[turn % races.length];
  const pages = Math.ceil(facts.length / SHOWN);
  const page = Math.floor(turn / races.length) % pages;
  return { heat, facts: facts.slice(page * SHOWN, (page + 1) * SHOWN) };
}

/** Facts from past years about the people in a race that's on a Wii. */
export function TvFacts({ facts, board }: { facts: PastFact[]; board: PublicState }) {
  const racer = (id: string) => board.racers.find((r) => r.id === id);
  return (
    <div className="flex h-full flex-col justify-center gap-4">
      {facts.map((f) => (
        <div key={f.id} className="flex min-h-0 max-h-[180px] flex-1 items-center gap-6 rounded-2xl border-2 border-line bg-card px-6">
          <div className="flex w-[196px] shrink-0 items-center justify-center gap-2">
            {f.racerIds.map((id, n) => (
              <div key={id} className="flex items-center gap-2">
                {n > 0 && <span className="font-display text-xl italic text-pink">VS</span>}
                <Avatar user={racer(id)} size={f.racerIds.length > 1 ? 76 : 92} />
              </div>
            ))}
          </div>
          <div className="min-w-0">
            <div className="font-display text-xl italic text-cyan">{f.when}</div>
            <p className="line-clamp-3 text-balance text-[32px] font-extrabold leading-tight">
              {f.text.split(/(\{\d\})/).map((part, k) => {
                const at = /^\{(\d)\}$/.exec(part);
                return at ? <span key={k} className="whitespace-nowrap text-gold">{racer(f.racerIds[Number(at[1])])?.name}</span> : part;
              })}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
