"use client";
import useSWR from "swr";
import { Loading } from "@/components/Btn";
import { Empty } from "@/components/ui";
import { useEvery } from "@/lib/client";
import { dateIE, euro, LEDGER_LABEL, timeIE } from "@/lib/format";
import type { Ledger } from "@/lib/ledger";

/** Everything that ever moved someone's balance, newest first. Admins only: the server refuses anyone else. */
export function BalanceHistory({ userId }: { userId: string }) {
  const { data, error } = useSWR<Ledger>(`/api/admin/ledger?user=${encodeURIComponent(userId)}`, { refreshInterval: useEvery(3000) });
  if (!data) return error ? <Empty>Couldn&apos;t load it. Trying again.</Empty> : <Loading />;
  if (data.length === 0) return <Empty>Nothing yet.</Empty>;
  return (
    <ul className="text-sm">
      {data.map((l) => (
        <li key={l.id} className="flex items-start justify-between gap-3 border-b border-line py-2 last:border-0">
          <div className="min-w-0">
            <b>{LEDGER_LABEL[l.type] ?? l.type}</b>
            {(l.bet || l.note) && <p className="break-words">{[l.bet, l.note].filter(Boolean).join(" · ")}</p>}
            <p className="text-xs text-muted">{dateIE(l.at).slice(0, 5)}, {timeIE(l.at)}{l.by && ` · by ${l.by}`}</p>
          </div>
          <div className="shrink-0 text-right">
            <b className={l.amountCents >= 0 ? "text-go" : "text-orange"}>{euro(l.amountCents, { sign: true })}</b>
            <p className="text-xs text-muted">Balance {euro(l.balanceCents)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
