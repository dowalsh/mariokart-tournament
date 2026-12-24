"use client";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Btn, LinkBtn, Loading } from "@/components/Btn";
import { FeedList } from "@/components/FeedList";
import { Shell } from "@/components/Shell";
import { Empty, Pill } from "@/components/ui";
import { useFeed, useMe } from "@/lib/client";

const PAGE = 50;

export default function FeedPage() {
  return (
    <Suspense fallback={<Shell><Loading /></Shell>}>
      <SeeBets />
    </Suspense>
  );
}

/** Every bet and message of the night, newest first, or just your own (/feed?show=mine). */
function SeeBets() {
  const mine = useSearchParams().get("show") === "mine";
  const show = (m: boolean) => window.history.replaceState(null, "", m ? "/feed?show=mine" : "/feed");
  return (
    <Shell>
      <h1 className="sr-only">See bets</h1>
      <div className="flex gap-2 px-4 pt-3">
        <Pill on={!mine} onClick={() => show(false)}>Everyone</Pill>
        <Pill on={mine} onClick={() => show(true)}>My bets</Pill>
      </div>
      <div className="p-4">{mine ? <Mine /> : <Everyone />}</div>
    </Shell>
  );
}

function Everyone() {
  const [limit, setLimit] = useState(PAGE);
  const { data } = useFeed({ limit });
  if (!data) return <Loading />;
  if (!data.items.length) return <Empty>No bets yet. Be the first!</Empty>;
  return (
    <>
      <FeedList items={data.items} />
      {data.more && <Btn className="btn-ghost mt-5 w-full" onClick={() => setLimit(limit + PAGE)}>Show older</Btn>}
    </>
  );
}

function Mine() {
  const { data: me } = useMe();
  const { data } = useFeed({ mine: true });
  if (me && !me.me)
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center">
        <p className="text-muted">Join to bet. Everything else is open to watch.</p>
        <LinkBtn href="/join" className="btn-gold">Join!</LinkBtn>
      </div>
    );
  if (!data) return <Loading />;
  if (!data.items.length) return <Empty>No bets yet. Pick a racer in Place bets.</Empty>;
  const open = data.items.filter((i) => i.bet.status === "OPEN");
  const done = data.items.filter((i) => i.bet.status !== "OPEN");
  return (
    <div className="flex flex-col gap-6">
      {open.length > 0 && <section><h2 className="label mb-3">OPEN</h2><FeedList items={open} /></section>}
      {done.length > 0 && <section><h2 className="label mb-3">SETTLED</h2><FeedList items={done} /></section>}
    </div>
  );
}
