"use client";
import type { MeData } from "@/lib/client";
import { euro } from "@/lib/format";
import type { PublicState } from "@/lib/state";
import { LinkBtn } from "./Btn";
import { useAuthMode } from "./Providers";
import { AvatarLink, NameLink } from "./ui";

const FACES = 12;

/** Pre-event, the top of the front page: get people signed up, then looking at the racers. */
export function Welcome({ board, me }: { board: PublicState; me: MeData | undefined }) {
  const { clerk } = useAuthMode();
  const user = me?.me?.user;
  const { signupCents, signupBalanceCents } = board.event;
  const whole = { whole: true };
  return (
    <div className="flex flex-col gap-4 px-4 pt-4">
      {!me ? null : !user ? (
        <>
          <div>
            <h1 className="hud-title text-6xl leading-none">MK26</h1>
            <p className="mt-3 text-lg font-bold leading-snug">The charity Mario Kart tournament. Race, bet on your friends, or both.</p>
          </div>
          <LinkBtn href="/join" className="btn-gold h-16 w-full font-display text-2xl italic">Join MK26</LinkBtn>
          <div className="rounded-2xl bg-card p-4">
            <p className="mb-2.5 text-center font-extrabold">{euro(signupCents, whole)} to join</p>
            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-bg p-2.5"><div className="font-display text-2xl text-pink">{euro(signupCents - signupBalanceCents, whole)}</div><div className="text-sm text-muted">to charity</div></div>
              <div className="rounded-xl bg-bg p-2.5"><div className="font-display text-2xl text-go">{euro(signupBalanceCents, whole)}</div><div className="text-sm text-muted">to bet with</div></div>
            </div>
          </div>
          <LinkBtn href="/racers" className="btn-ghost w-full">Raced before? Find your profile</LinkBtn>
          {clerk && <LinkBtn href="/sign-in?redirect_url=/" className="self-center py-1 text-sm font-bold text-cyan underline">Already joined? Sign in</LinkBtn>}
        </>
      ) : user.status === "REJECTED" ? null : (
        <>
          <div>
            <h1 className="hud-title text-4xl leading-tight">{user.status === "APPROVED" ? "YOU'RE IN!" : "NEARLY IN!"}</h1>
            <p className="mt-2 text-muted">
              {user.status === "APPROVED" ? "Have a look at who else is in while you wait." : `Pay your ${euro(signupCents, whole)} and an admin will let you in. Have a look at the racers while you wait.`}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {user.status === "APPROVED" ? <LinkBtn href="/me" className="btn-ghost">My profile</LinkBtn> : <LinkBtn href="/join" className="btn-gold">Pay {euro(signupCents, whole)}</LinkBtn>}
            <LinkBtn href="/racers" className={user.status === "APPROVED" ? "btn-gold" : "btn-ghost"}>See the racers</LinkBtn>
          </div>
        </>
      )}
      <WhosIn board={board} />
    </div>
  );
}

/** Only people an admin has approved, so everyone here has paid. */
function WhosIn({ board }: { board: PublicState }) {
  const people = board.users.filter((u) => u.status === "APPROVED");
  if (!people.length) return null;
  // Photos first, then the racers.
  const faces = people.slice().sort((a, b) => +!!b.photo - +!!a.photo || +!!b.racerId - +!!a.racerId).slice(0, FACES);
  const racing = board.racers.filter((r) => r.racing).length;
  return (
    <section aria-labelledby="whosin">
      <h2 id="whosin" className="label mb-2">WHO&apos;S IN ({people.length}{racing > 0 && ` · ${racing} RACING`})</h2>
      <ul className="grid grid-cols-6 gap-2">
        {faces.map((u) => (
          <li key={u.id} className="flex min-w-0 flex-col items-center gap-1">
            <AvatarLink user={u} size={46} />
            <NameLink user={u} className="w-full truncate text-center text-[11px] font-bold" />
          </li>
        ))}
      </ul>
      {people.length > FACES && <p className="mt-2 text-sm text-muted">and {people.length - FACES} more</p>}
    </section>
  );
}
