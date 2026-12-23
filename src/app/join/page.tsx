"use client";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { PhotoCapture } from "@/components/PhotoCapture";
import { useAuthMode } from "@/components/Providers";
import { Shell } from "@/components/Shell";
import { toast } from "@/components/Toast";
import { act, ApiError, useBoard, useMe } from "@/lib/client";
import { euro } from "@/lib/format";

type Entry = { id: string; name: string; claimed: boolean };

export default function JoinPage() {
  const { data: me, isLoading } = useMe();
  const { data: board } = useBoard();
  const { clerk, fakeAuth } = useAuthMode();
  if (isLoading || !me) return <Shell><p className="p-6 text-muted">Loading…</p></Shell>;

  // Step 0: sign in (Clerk, or the local dev picker).
  if (!me.signedIn)
    return (
      <Shell>
        <div className="flex flex-col gap-4 p-6">
          <h1 className="hud-title text-4xl">JOIN MK26</h1>
          <p className="text-muted">
            {euro(board?.event.signupCents ?? 2500)} to join: {euro((board?.event.signupCents ?? 2500) - (board?.event.signupBalanceCents ?? 1000))} goes to the charity and you get{" "}
            {euro(board?.event.signupBalanceCents ?? 1000)} to bet with.
          </p>
          {clerk ? (
            <>
              <Link href="/sign-up?redirect_url=/join" className="btn-gold">Create an account</Link>
              <Link href="/sign-in?redirect_url=/join" className="btn-ghost">I already have one</Link>
            </>
          ) : fakeAuth ? (
            <Link href="/dev" className="btn-gold">Dev sign-in</Link>
          ) : (
            <p className="text-orange">Sign-in isn&apos;t configured yet (set the Clerk keys).</p>
          )}
        </div>
      </Shell>
    );

  if (!me.me) return <Shell><JoinForm accountName={me.accountName ?? null} /></Shell>;

  const u = me.me.user;
  return (
    <Shell>
      <div className="flex flex-col gap-4 p-6">
        {u.status === "APPROVED" ? (
          <>
            <h1 className="hud-title text-4xl">YOU&apos;RE IN!</h1>
            <p className="text-muted">Your balance is {euro(u.balanceCents)}. Good luck.</p>
            <Link href="/" className="btn-gold">Go racing</Link>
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
            <Link href="/" className="btn-ghost">Browse the races</Link>
          </>
        )}
      </div>
    </Shell>
  );
}

function JoinForm({ accountName }: { accountName: string | null }) {
  const { data: list } = useSWR<Entry[]>("/api/racer-list");
  const [racing, setRacing] = useState<boolean | null>(null);
  const [entry, setEntry] = useState<Entry | null>(null);
  const [createNew, setCreateNew] = useState(false);
  const [name, setName] = useState(accountName ?? "");
  const [search, setSearch] = useState("");
  const [photo, setPhoto] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [joined, setJoined] = useState(false);
  const ready = racing === false ? !!name.trim() : racing && (entry || (createNew && name.trim()));
  // With a name on the Clerk account there's nothing to type: it's used as is.
  const askName = !accountName;
  const filtered = (list ?? []).filter((e) => e.name.toLowerCase().includes(search.toLowerCase()));

  async function submit() {
    setBusy(true);
    try {
      await act("join", {
        input: { displayName: entry?.name ?? name, isRacer: !!racing, racerListEntryId: entry?.id ?? null, photoData: photo },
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
      <div className="flex flex-col gap-3 p-6">
        <h1 className="hud-title text-4xl">YOU&apos;RE SIGNED UP</h1>
        <p className="text-muted">Loading the payment step…</p>
      </div>
    );

  return (
    <div className="flex flex-col gap-5 p-6">
      {accountName && <p className="text-muted">Hi <b className="text-ink">{accountName}</b>!</p>}
      <h1 className="hud-title text-4xl">RACING TONIGHT?</h1>
      <div className="grid grid-cols-2 gap-3">
        <button className={racing === true ? "btn-gold h-14" : "btn-ghost h-14"} onClick={() => setRacing(true)}>Yes, I&apos;m racing</button>
        <button className={racing === false ? "btn-gold h-14" : "btn-ghost h-14"} onClick={() => { setRacing(false); setEntry(null); }}>No, just betting</button>
      </div>

      {racing === true && !createNew && (
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="search">FIND YOUR NAME</label>
          <input id="search" className="input" placeholder="Search the racer list" value={search} onChange={(e) => setSearch(e.target.value)} />
          <div className="flex max-h-64 flex-col gap-1 overflow-y-auto">
            {filtered.map((e) => (
              <button
                key={e.id}
                onClick={() => setEntry(e)}
                className={`flex items-center justify-between rounded-xl px-3 py-3 text-left font-bold ${entry?.id === e.id ? "bg-cardhi ring-2 ring-gold" : "bg-card"}`}
              >
                {e.name}
                {e.claimed && <span className="text-[10px] text-orange">ALREADY CLAIMED · ADMIN WILL CHECK</span>}
              </button>
            ))}
            {list && filtered.length === 0 && <p className="text-sm text-muted">No match.</p>}
          </div>
          <button className="text-sm font-bold text-cyan underline" onClick={() => { setCreateNew(true); setEntry(null); }}>
            Not on the list?{accountName ? ` Join as ${accountName}` : " Create new"}
          </button>
        </div>
      )}

      {racing === true && createNew && !askName && (
        <div className="flex flex-col gap-1 rounded-xl bg-card p-3 text-sm">
          <span>You&apos;ll join as a new racer: <b>{accountName}</b>. Race marshals will soon approve your entry.</span>
          <button className="text-left text-muted underline" onClick={() => setCreateNew(false)}>Back to the list</button>
        </div>
      )}
      {askName && (racing === false || createNew) && (
        <div className="flex flex-col gap-2">
          <label className="label" htmlFor="name">YOUR NAME</label>
          <input id="name" className="input" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Niamh" />
          {createNew && <button className="text-left text-sm text-muted underline" onClick={() => setCreateNew(false)}>Back to the list</button>}
        </div>
      )}

      {racing !== null && (
        <div className="flex flex-col items-center gap-2">
          <span className="label">PHOTO</span>
          <PhotoCapture value={photo} onChange={setPhoto} />
        </div>
      )}

      <button className="btn-gold h-12 text-lg" disabled={!ready || busy} onClick={submit}>Next: pay €25</button>
    </div>
  );
}
