"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import useSWR from "swr";
import { Btn, LinkBtn, Loading } from "@/components/Btn";
import { PhotoCapture } from "@/components/PhotoCapture";
import { useAuthMode } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import { toast } from "@/components/Toast";
import { act, ApiError, useBoard, useMe } from "@/lib/client";
import { euro } from "@/lib/format";
import { plain, similarRacers } from "@/lib/names";

/** Once Round 1 is drawn nobody new can race, so signing up is for betting only. */
const LateNote = () => <p className="rounded-xl bg-card p-3 text-sm font-bold text-cyan">If you&apos;re late and want to race, talk to Dylan.</p>;

type Entry = { id: string; name: string; claimed: boolean; years: number[] };

export default function JoinPage() {
  return (
    <Suspense fallback={<Shell><Loading /></Shell>}>
      <Join />
    </Suspense>
  );
}

/** /join?racer=<id> comes from "Claim this profile": that racer is already picked, before and after signing in. */
function Join() {
  const claim = useSearchParams().get("racer");
  const { data: me, isLoading } = useMe();
  const { data: board } = useBoard();
  const { clerk, fakeAuth } = useAuthMode();
  const drawn = !!board?.rounds.length;
  if (isLoading || !me || !board) return <Shell><Loading /></Shell>;

  const claiming = board?.racers.find((r) => r.id === claim);
  const back = encodeURIComponent(claim ? `/join?racer=${encodeURIComponent(claim)}` : "/join");
  const preEvent = board?.event.status === "PRE_EVENT";

  // Step 0: sign in (Clerk, or the local dev picker).
  if (!me.signedIn)
    return (
      <Shell>
        <div className="flex flex-col gap-4 p-6">
          <h1 className="hud-title text-4xl">JOIN MK26</h1>
          {claiming && !drawn && <p className="text-lg font-bold">You&apos;re joining as <span className="text-gold">{claiming.name}</span>.</p>}
          <p className="text-muted">
            Part of your entry goes to charity and the rest is yours to bet with.
          </p>
          {drawn && <LateNote />}
          {clerk ? (
            <>
              <LinkBtn href={`/sign-up?redirect_url=${back}`} className="btn-gold">Create an account</LinkBtn>
              <LinkBtn href={`/sign-in?redirect_url=${back}`} className="btn-ghost">I already have one</LinkBtn>
            </>
          ) : fakeAuth ? (
            <LinkBtn href="/dev" className="btn-gold">Dev sign-in</LinkBtn>
          ) : (
            <p className="text-orange">Sign-in isn&apos;t configured yet (set the Clerk keys).</p>
          )}
        </div>
      </Shell>
    );

  if (!me.me) return <Shell><JoinForm accountName={me.accountName ?? null} drawn={drawn} claim={drawn ? null : claim} /></Shell>;

  const u = me.me.user;
  return (
    <Shell>
      <div className="flex flex-col gap-4 p-6">
        {u.status === "APPROVED" ? (
          <>
            <h1 className="hud-title text-4xl">YOU&apos;RE IN!</h1>
            <p className="text-muted">Your balance is {euro(u.balanceCents)}. Good luck.</p>
            {preEvent ? <LinkBtn href="/racers" className="btn-gold">See the racers</LinkBtn> : <LinkBtn href="/" className="btn-gold">Go racing</LinkBtn>}
          </>
        ) : u.status === "REJECTED" ? (
          <>
            <h1 className="hud-title text-4xl">NOT APPROVED</h1>
            <p className="text-muted">Talk to an admin.</p>
          </>
        ) : (
          <>
            <h1 className="hud-title text-4xl">PAY TO PLAY</h1>
            <div className="rounded-2xl bg-card p-4">
              <p className="mb-3">
                Pay <b className="font-display text-xl text-gold">{euro(board?.event.signupCents ?? 2500)}</b> by Revolut or cash with reference:
              </p>
              <p className="mb-4 rounded-xl bg-bg p-3 text-center font-display text-2xl tracking-wider text-cyan">{u.paymentRef}</p>
              <a href={board?.event.revolutUrl} target="_blank" rel="noreferrer" className="btn-gold w-full">Open Revolut</a>
            </div>
            <div className="rounded-2xl border-2 border-gold p-4 text-center">
              <div className="font-display text-lg text-gold">WAITING FOR APPROVAL</div>
              <p className="text-sm text-muted">Once an admin sees your payment you&apos;ll get {euro(board?.event.signupBalanceCents ?? 1000)} to bet with. Browse away meanwhile.</p>
            </div>
            {preEvent ? <LinkBtn href="/racers" className="btn-ghost">See the racers</LinkBtn> : <LinkBtn href="/" className="btn-ghost">Browse the races</LinkBtn>}
          </>
        )}
      </div>
    </Shell>
  );
}

function JoinForm({ accountName, drawn, claim }: { accountName: string | null; drawn: boolean; claim: string | null }) {
  const { data: list } = useSWR<Entry[]>("/api/racer-list");
  const [choice, setRacing] = useState<boolean | null>(null);
  const racing = drawn ? false : choice; // the draw can come out while they're filling this in
  const [entry, setEntry] = useState<Entry | null>(null);
  const [createNew, setCreateNew] = useState(false);
  const [name, setName] = useState(accountName ?? "");
  const [search, setSearch] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const claimed = list?.find((e) => e.id === claim);
  useEffect(() => {
    if (!claimed) return;
    setRacing(true);
    setEntry(claimed);
    setSearch(claimed.name);
    // Once, when the list is in: a later refresh of it must not undo what they've picked since.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [claimed?.id]);
  const ready = racing === false ? !!name.trim() : racing && (entry || (createNew && name.trim()));
  // With a name on the Clerk account there's nothing to type: it's used as is.
  const askName = !accountName;
  const guesses = similarRacers(name, (list ?? []).filter((e) => !e.claimed));
  const matches = (list ?? []).filter((e) => plain(e.name).includes(plain(search)));
  // Before they type, anyone with a name like theirs goes to the top.
  const filtered = search.trim() ? matches : [...guesses, ...matches.filter((e) => !guesses.includes(e))];
  const row = (e: Entry) => (
    <Btn
      key={e.id}
      aria-pressed={entry?.id === e.id}
      onClick={() => { setEntry(e); setCreateNew(false); }}
      className={`flex items-center justify-between gap-3 rounded-xl px-3 py-3 text-left font-bold ${entry?.id === e.id ? "bg-cardhi ring-2 ring-inset ring-gold" : "bg-card"}`}
    >
      <span className="min-w-0 truncate">{e.name}</span>
      {e.claimed ? (
        <span className="shrink-0 text-[10px] text-orange">CLAIMED · ADMIN WILL CHECK</span>
      ) : (
        e.years.length > 0 && <span className="shrink-0 text-xs font-semibold text-muted">Last raced {e.years[0]}</span>
      )}
    </Btn>
  );

  async function submit() {
    setBusy(true);
    try {
      await act("join", {
        input: { displayName: (racing && entry?.name) || name, isRacer: !!racing, racerListEntryId: racing ? entry?.id ?? null : null, photoData: photo },
      });
      // The payment step replaces this form as soon as /api/me returns the new account.
      setJoined(true);
    } catch (e) {
      toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (joined)
    return (
      <div className="flex flex-col gap-3 p-6 text-center">
        <h1 className="hud-title text-4xl">YOU&apos;RE SIGNED UP</h1>
        <Loading>Loading the payment step…</Loading>
      </div>
    );

  return (
    <div className="flex flex-col gap-5 p-6">
      {accountName && <p className="text-muted">Hi <b className="text-ink">{accountName}</b>!</p>}
      {drawn ? (
        <>
          <h1 className="hud-title text-4xl">JOIN THE BETTING</h1>
          <LateNote />
        </>
      ) : (
        <>
          <h1 className="hud-title text-4xl">RACING TONIGHT?</h1>
          <div className="grid grid-cols-2 gap-3">
            <Btn className={racing === true ? "btn-gold h-14" : "btn-ghost h-14"} onClick={() => setRacing(true)}>Yes, I&apos;m racing</Btn>
            <Btn className={racing === false ? "btn-gold h-14" : "btn-ghost h-14"} onClick={() => { setRacing(false); setEntry(null); setCreateNew(false); }}>No, just betting</Btn>
          </div>
        </>
      )}

      {racing === true && !createNew && (
        <div className="flex flex-col gap-2">
          <h2 className="font-display text-xl">Raced before? Find your name</h2>
          <p className="text-sm text-muted">Your past results and Kart IQ come with it.</p>
          <input id="search" aria-label="Find your name" className="input" placeholder="Search" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
            {filtered.map(row)}
            {list && filtered.length === 0 && <p className="text-sm text-muted">No match. Try just your first name.</p>}
          </div>
          <Btn className="btn-ghost mt-1 h-auto min-h-[56px] flex-col !gap-0 py-2" onClick={() => { setCreateNew(true); setEntry(null); }}>
            First time racing?
            <span className="text-xs font-semibold text-muted">Or can&apos;t find your name</span>
          </Btn>
        </div>
      )}

      {racing === true && createNew && (
        <div className="flex flex-col gap-3">
          <h2 className="font-display text-xl">First time racing</h2>
          {askName ? (
            <div>
              <label className="label" htmlFor="name">YOUR NAME</label>
              <input id="name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Niamh" />
            </div>
          ) : (
            <p className="rounded-xl bg-card p-3 text-sm">You&apos;ll join as a new racer: <b>{accountName}</b>.</p>
          )}
          {guesses.length > 0 && (
            <div className="flex flex-col gap-1 rounded-xl border-2 border-orange p-3">
              <p className="mb-1 text-sm font-bold text-orange">Raced before? Tap your name if it&apos;s here:</p>
              {guesses.map(row)}
            </div>
          )}
          <Btn className="self-start text-sm font-bold text-cyan underline" onClick={() => setCreateNew(false)}>Back to the list</Btn>
        </div>
      )}
      {askName && racing === false && (
        <div>
          <label className="label" htmlFor="name">YOUR NAME</label>
          <input id="name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Niamh" />
        </div>
      )}

      {racing !== null && (
        <div className="flex flex-col items-center gap-2">
          <span className="label">PHOTO</span>
          <PhotoCapture value={photo} onChange={setPhoto} />
        </div>
      )}

      <Btn className="btn-gold h-12 text-lg" disabled={!ready || busy} onClick={submit}>Next: signup fee €€€!</Btn>
    </div>
  );
}
