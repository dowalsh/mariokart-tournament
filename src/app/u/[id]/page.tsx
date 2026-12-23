"use client";
import { use } from "react";
import useSWR from "swr";
import { BetList, type BetRow } from "@/components/BetList";
import { Shell } from "@/components/Shell";
import { Loading } from "@/components/Btn";
import { Avatar } from "@/components/ui";
import { useBoard } from "@/lib/client";
import { euro } from "@/lib/format";

type Data = { user: { id: string; name: string; isRacer: boolean; balanceCents: number; photo: string | null }; bets: BetRow[] };

export default function UserPage({ params: p }: { params: Promise<{ id: string }> }) {
  const params = use(p);
  const { data } = useSWR<Data>(`/api/users/${params.id}`, { refreshInterval: 3000 });
  const { data: board } = useBoard();
  if (!data) return <Shell><Loading /></Shell>;
  const open = data.bets.filter((b) => b.status === "OPEN");
  const settled = data.bets.filter((b) => b.status !== "OPEN");
  return (
    <Shell>
      <div className="flex items-center gap-3 p-4">
        <Avatar user={data.user} size={64} />
        <div>
          <h1 className="hud-title text-3xl">{data.user.name.toUpperCase()}</h1>
          <p className="text-sm text-muted">{data.user.isRacer ? "Racer · " : ""}Balance <b className="text-ink">{euro(data.user.balanceCents)}</b></p>
        </div>
      </div>
      <section className="px-4 pb-4"><div className="label mb-2">OPEN BETS</div><BetList bets={open} board={board} empty="No open bets." /></section>
      <section className="px-4"><div className="label mb-2">SETTLED</div><BetList bets={settled} board={board} empty="Nothing settled yet." /></section>
    </Shell>
  );
}
