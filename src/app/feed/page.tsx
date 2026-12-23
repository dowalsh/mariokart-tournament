"use client";
import { useState } from "react";
import { Btn, Loading } from "@/components/Btn";
import { FeedList } from "@/components/FeedList";
import { Shell } from "@/components/Shell";
import { Empty } from "@/components/ui";
import { useFeed } from "@/lib/client";

const PAGE = 50;

/** Every bet and message of the night, newest first. */
export default function FeedPage() {
  const [limit, setLimit] = useState(PAGE);
  const { data } = useFeed({ limit });
  return (
    <Shell>
      <div className="p-4">
        <h1 className="hud-title mb-4 text-3xl">FEED</h1>
        {!data ? (
          <Loading />
        ) : data.items.length === 0 ? (
          <Empty>No bets yet. Place one on Racing and add a message.</Empty>
        ) : (
          <FeedList items={data.items} />
        )}
        {data?.more && <Btn className="btn-ghost mt-5 w-full" onClick={() => setLimit(limit + PAGE)}>Show older</Btn>}
      </div>
    </Shell>
  );
}
