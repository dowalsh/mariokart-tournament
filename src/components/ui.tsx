"use client";
import Link from "next/link";
import { useEffect } from "react";
import type { PublicState } from "@/lib/state";

import { Btn } from "./Btn";

const SWATCH = ["#FF3D8B", "#FFD23D", "#3DE0FF", "#A98BFF", "#3DFFA0", "#FF9A55"];

export type BoardUser = PublicState["users"][number];

export function Avatar({ user, size = 30 }: { user?: { id: string; name: string; photo: string | null } | null; size?: number }) {
  if (!user) return <div style={{ width: size, height: size }} className="rounded-lg bg-line" />;
  const color = SWATCH[[...user.id].reduce((s, c) => s + c.charCodeAt(0), 0) % SWATCH.length];
  if (user.photo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.photo} alt="" width={size} height={size} className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size }} />;
  return (
    <div
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-lg font-display text-bg"
      style={{ width: size, height: size, background: color, fontSize: size * 0.46 }}
    >
      {user.name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export type BoardRacer = PublicState["racers"][number];

/** A user, or a racer (links to the racer's account if one is linked). */
export function NameLink({
  user,
  className = "",
}: {
  user?: { id: string; name: string; userId?: string | null } | null;
  className?: string;
}) {
  if (!user) return <span className={className}>Someone</span>;
  const href = user.userId !== undefined ? user.userId : user.id;
  if (!href) return <span className={className}>{user.name}</span>;
  return (
    <Link href={`/u/${href}`} className={`hover:underline ${className}`}>
      {user.name}
    </Link>
  );
}

/** `back` shows a Back button that stays in view while scrolling. Turn it off only where another button plainly closes the sheet. */
export function Sheet({ open, onClose, children, title, back = true }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string; back?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-3xl border-t-4 border-gold bg-panel p-5 pb-8 sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {back && (
          <div className="sticky -top-5 z-10 -mx-5 -mt-5 mb-3 bg-panel px-5 pb-2 pt-4">
            <Btn type="button" className="btn-ghost" onClick={onClose}>← Back</Btn>
          </div>
        )}
        {title && <h2 className="hud-title mb-4 text-2xl">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Confirm({
  open, title, body, confirmLabel = "Confirm", onConfirm, onClose, busy,
}: { open: boolean; title: string; body?: React.ReactNode; confirmLabel?: string; onConfirm: () => unknown; onClose: () => void; busy?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} back={false}>
      {body && <div className="mb-5 text-muted">{body}</div>}
      <div className="grid grid-cols-2 gap-3">
        <Btn className="btn-ghost" onClick={onClose}>Cancel</Btn>
        <Btn className="btn-gold" onClick={onConfirm} disabled={busy}>{confirmLabel}</Btn>
      </div>
    </Sheet>
  );
}

export function StateBadge({ state, lockedBy }: { state: string; lockedBy?: string | null }) {
  const map: Record<string, [string, string]> = {
    OPEN: ["BETS OPEN", "text-go"],
    LOCKED: [`🔒 LOCKED${lockedBy ? ` BY ${lockedBy.toUpperCase()}` : ""}`, "text-orange"],
    TENTATIVE: ["TENTATIVE RESULT", "text-gold"],
    APPROVED: ["RESULT FINAL", "text-cyan"],
    DRAFT: ["DRAFT", "text-muted"],
  };
  const [label, cls] = map[state] ?? [state, "text-muted"];
  return <span className={`text-[10px] font-extrabold tracking-[0.1em] ${cls}`}>{label}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border-2 border-dashed border-line p-6 text-center text-muted">{children}</div>;
}
