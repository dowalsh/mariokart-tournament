"use client";
import { useState } from "react";
import useSWR from "swr";
import { act, ApiError, useEvery, useMe } from "@/lib/client";
import type { getAdminState } from "@/lib/state";
import { toast } from "./Toast";
import { FoldArrow } from "./ui";

// Everything only admins or marshals can see is violet, and nothing else in the app is.
// Wrap it in <StaffBox>, and use btn-staff / btn-staff-ghost for the buttons inside.

export type Admin = Awaited<ReturnType<typeof getAdminState>>;
export type StaffRole = "ADMIN" | "MARSHAL";

/** What the signed-in person can do. Marshal tools are for admins too. */
export function useStaff() {
  const { data } = useMe();
  const user = data?.me?.user;
  const admin = user?.role === "ADMIN";
  return { admin, marshal: admin || user?.role === "MARSHAL" };
}

/** Everything the admin panel knows. Undefined, and never fetched, for anyone who isn't an admin. */
export function useAdminData() {
  const { admin } = useStaff();
  return useSWR<Admin>(admin ? "/api/admin" : null, { refreshInterval: useEvery(3000) });
}

/** Runs a write and says how it went. Throws if it failed, so a chain stops there. */
export async function run<T = unknown>(type: string, payload: Record<string, unknown> = {}, ok?: string): Promise<T> {
  try {
    const r = await act<T>(type, payload);
    if (ok) toast.ok(ok);
    return r;
  } catch (e) {
    toast.err(e instanceof ApiError ? e.message : "Something went wrong.");
    throw e;
  }
}
export const quiet = (p: Promise<unknown>) => p.catch(() => {});
export const toCents = (s: string) => Math.round(parseFloat(s.replace(",", ".").replace("−", "-")) * 100);

const LABEL: Record<StaffRole, string> = { ADMIN: "ADMIN ONLY", MARSHAL: "MARSHALS" };

export function StaffTag({ role }: { role: StaffRole }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-violet px-1.5 py-0.5 text-[10px] font-extrabold tracking-[0.08em] text-bg">
      <svg aria-hidden viewBox="0 0 12 14" width="9" height="11" fill="currentColor"><path d="M6 0 12 2v5c0 3.5-2.6 5.9-6 7C2.6 12.9 0 10.5 0 7V2z" /></svg>
      {LABEL[role]}
    </span>
  );
}

/** The violet box around anything only staff see. `fold` starts it closed, showing just its title. */
export function StaffBox({ role, title, fold, className = "", children }: { role: StaffRole; title?: string; fold?: boolean; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(!fold);
  const head = (
    <>
      <StaffTag role={role} />
      {title && <span className="min-w-0 flex-1 truncate text-left text-sm font-extrabold text-ink">{title}</span>}
    </>
  );
  return (
    <section aria-label={`${LABEL[role].toLowerCase()}${title ? `: ${title}` : ""}`} className={`rounded-2xl border-2 border-violet bg-violet/10 p-3 ${className}`}>
      {fold ? (
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="-m-3 flex w-[calc(100%+1.5rem)] items-center gap-2 p-3">
          {head}
          <FoldArrow open={open} className="ml-auto text-violet" />
        </button>
      ) : (
        <div className="flex items-center gap-2">{head}</div>
      )}
      {open && <div className={fold ? "mt-4" : "mt-2.5"}>{children}</div>}
    </section>
  );
}
