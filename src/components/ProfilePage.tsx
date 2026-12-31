"use client";
import { useRouter } from "next/navigation";
import { useBoard, useMe, useRacers } from "@/lib/client";
import { LinkBtn, Loading } from "./Btn";
import { usePostSeason } from "./Mode";
import { racedThisYear } from "./RacerProgress";
import { Experience, RacerStats } from "./RacerProfile";
import { BalanceHistory } from "./admin/BalanceHistory";
import { PersonControls } from "./admin/People";
import { Shell } from "./Shell";
import { StaffBox, useAdminData } from "./Staff";
import { Avatar, Empty } from "./ui";

/** Anyone's profile, by racer or by account. Only admins see balances on it. */
export function ProfilePage({ racerId, userId }: { racerId?: string; userId?: string }) {
  const router = useRouter();
  const post = usePostSeason();
  const { data: racers } = useRacers();
  const { data: board } = useBoard();
  const { data: admin } = useAdminData();
  const { data: me } = useMe();
  if (!racers || !board) return <Shell><Loading /></Shell>;
  const racer = racers.find((r) => (racerId ? r.id === racerId : r.userId === userId));
  const person = racer ?? board.users.find((u) => u.id === userId);
  // Admins get their controls here. People still waiting for approval aren't on the board, so look them up too.
  const account = admin?.users.find((u) => (racerId ? u.listId === racerId : u.id === userId));
  const entry = admin?.racerList.find((r) => r.id === (racerId ?? account?.listId));
  // Opened from a shared link there's nothing to go back to.
  const back = () => (window.history.length > 1 ? router.back() : router.push("/racers"));
  return (
    <Shell>
      <button type="button" onClick={back} className="px-4 pb-1 pt-4 text-sm font-bold text-cyan">‹ Back</button>
      {!person ? (
        <div className="p-4"><Empty>Can&apos;t find that person.</Empty></div>
      ) : (
        <>
          <div className="flex items-center gap-3.5 p-4">
            <span className={!post && racer && !racer.racing && !racedThisYear(board, racer.id) ? "shrink-0 rounded-2xl border-2 border-dashed border-muted p-1 [&>*]:opacity-45" : "shrink-0"}><Avatar user={person} size={72} /></span>
            <div className="min-w-0">
              <h1 className="hud-title break-words text-[26px] leading-tight">{person.name.toUpperCase()}</h1>
              {racer ? <Experience racer={racer} /> : <p className="mt-1.5 text-sm text-muted">Here for the betting</p>}
            </div>
          </div>
          {admin && (account || entry) && (
            <StaffBox role="ADMIN" title={`Manage ${person.name}`} fold className="mx-4 mb-5">
              <PersonControls person={{ racer: entry, user: account }} data={admin} />
            </StaffBox>
          )}
          {account && (
            <StaffBox role="ADMIN" title="Balance history" fold className="mx-4 mb-5">
              <BalanceHistory userId={account.id} />
            </StaffBox>
          )}
          {/* Pre-event, anyone who hasn't joined can claim a racer nobody's been approved as. An admin still checks it. */}
          {racer && !racer.userId && board.event.status === "PRE_EVENT" && me && !me.me && (
            <div className="mx-4 mb-5 rounded-2xl border-2 border-gold p-4 text-center">
              <p className="mb-3 font-extrabold">Is this you?</p>
              <LinkBtn href={`/join?racer=${racer.id}`} className="btn-gold w-full">Claim this profile and join</LinkBtn>
            </div>
          )}
          {post && racer && <div className="px-4 pb-5"><LinkBtn href={`/racers?compare=${racer.id}`} className="btn-go w-full md:w-auto">Compare with another racer</LinkBtn></div>}
          {racer && <RacerStats racer={racer} />}
        </>
      )}
    </Shell>
  );
}
