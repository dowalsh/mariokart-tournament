"use client";
import type { PublicState } from "@/lib/state";
import { formatTime } from "@/lib/timeTrial";
import { Btn } from "./Btn";
import { quiet, run } from "./Staff";

/** Suggested time trial corrections: on the Time Trial page for marshals, and in the admin To do. */
export function Corrections({ board, canApprove }: { board: PublicState; canApprove: boolean }) {
  const t = board.timeTrial;
  return (
    <ul className="flex flex-col gap-2">
      {t.corrections.map((c) => {
        const now = t.rows.find((r) => r.racerId === c.racerId)?.ms;
        return (
          <li key={c.id} className="rounded-xl bg-bg p-3">
            <p className="font-bold">
              {board.racers.find((r) => r.id === c.racerId)?.name}: <span className="tabular-nums text-muted line-through">{now != null && formatTime(now)}</span>{" "}
              <span className="tabular-nums text-gold">{formatTime(c.ms)}</span>
            </p>
            <p className="text-xs text-muted">Suggested by {c.by}</p>
            {canApprove && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Btn className="btn-staff-ghost" onClick={() => quiet(run("handleCorrection", { id: c.id, approve: false }, "Correction rejected"))}>Reject</Btn>
                <Btn className="btn-staff" onClick={() => quiet(run("handleCorrection", { id: c.id, approve: true }, "Correction approved"))}>Approve</Btn>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}
