"use client";
import Link from "next/link";
import { useEffect } from "react";
import { ordinal } from "@/lib/format";
import type { PublicState } from "@/lib/state";

import { Btn } from "./Btn";

const SWATCH = ["#FF3D8B", "#FFD23D", "#3DE0FF", "#6C9BFF", "#3DFFA0", "#FF9A55"];

export type BoardUser = PublicState["users"][number];

/** `color` is their racer colour in a race: a border round their photo, or the square behind their initial. */
export function Avatar({ user, size = 30, color }: { user?: { id: string; name: string; photo: string | null } | null; size?: number; color?: string }) {
  if (!user) return <div style={{ width: size, height: size }} className="rounded-lg bg-line" />;
  const swatch = SWATCH[[...user.id].reduce((s, c) => s + c.charCodeAt(0), 0) % SWATCH.length];
  if (user.photo)
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={user.photo} alt="" width={size} height={size} className="shrink-0 rounded-lg object-cover" style={{ width: size, height: size, border: color && `${size >= 60 ? 4 : 3}px solid ${color}` }} />;
  return (
    <div
      aria-hidden
      className="flex shrink-0 items-center justify-center rounded-lg font-display text-bg"
      style={{ width: size, height: size, background: color ?? swatch, fontSize: size * 0.46 }}
    >
      {user.name.replace(/^T: /, "").slice(0, 1).toUpperCase()}
    </div>
  );
}

export type BoardRacer = PublicState["racers"][number];

/** A user, or a racer (racers carry a userId, even when it's null). */
type Person = { id: string; name: string; photo?: string | null; userId?: string | null };

/** Racers open their racer profile; accounts open /u, which shows the racer profile if they have one. */
const profileHref = (p: Person) => (p.userId !== undefined ? `/racer/${p.id}` : `/u/${p.id}`);

export function NameLink({ user, className = "" }: { user?: Person | null; className?: string }) {
  if (!user) return <span className={className}>Someone</span>;
  return (
    <Link href={profileHref(user)} className={`hover:underline ${className}`}>
      {user.name}
    </Link>
  );
}

/** Their photo, linked like NameLink. Hidden from screen readers and tabbing, since the name beside it is the same link. */
export function AvatarLink({ user, size, color }: { user?: (Person & { photo: string | null }) | null; size?: number; color?: string }) {
  if (!user) return <Avatar user={user} size={size} />;
  return (
    <Link href={profileHref(user)} aria-hidden tabIndex={-1} className="shrink-0">
      <Avatar user={user} size={size} color={color} />
    </Link>
  );
}

const RANK = ["text-medal [text-shadow:2px_2px_0_#FF3D8B]", "text-[#C9C6F0] [text-shadow:2px_2px_0_#3DE0FF]", "text-orange"];

/** A finishing place in the racing style: 1ST, 2ND, 3RD. */
export function Place({ n, className = "text-2xl" }: { n: number; className?: string }) {
  return (
    <span className={`whitespace-nowrap font-display italic leading-none ${RANK[n - 1] ?? "text-muted"} ${className}`}>
      {n}
      <span className="ml-0.5 text-[11px] [text-shadow:none]">{ordinal(n).slice(-2).toUpperCase()}</span>
    </span>
  );
}

/** Shortest odds first. No places or medal colours here: those are kept for results. */
export function byOdds<T extends { lines: { WIN: { pays5Cents: number } } }>(racers: T[]): T[] {
  return racers.slice().sort((a, b) => a.lines.WIN.pays5Cents - b.lines.WIN.pays5Cents);
}

/** For a year they missed. */
export const OffGrid = ({ className = "" }: { className?: string }) => <span className={`italic text-muted ${className}`}>Off Grid</span>;

/** Links that look like a switch, for the sections inside a tab. */
export function Switch({ items, active }: { items: { href: string; label: string }[]; active: string }) {
  return (
    <nav className="mx-4 mt-3 flex gap-1 rounded-xl border border-line bg-panel p-1">
      {items.map((x) => (
        <Link
          key={x.href}
          href={x.href}
          aria-current={x.href === active ? "page" : undefined}
          className={`flex h-10 items-center justify-center rounded-lg text-sm ${items.length > 3 ? "flex-auto px-1.5 text-[13px]" : "flex-1"} ${x.href === active ? "bg-gold font-extrabold text-bg" : "font-semibold text-muted"}`}
        >
          {x.label}
        </Link>
      ))}
    </nav>
  );
}

export function Pill({ on, onClick, children }: { on: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={`h-9 rounded-full border-2 px-4 text-[13px] font-bold ${on ? "border-cyan text-cyan" : "border-line text-muted"}`}
    >
      {children}
    </button>
  );
}

/** `back` shows a Back button that stays in view while scrolling. Turn it off only where another button plainly closes the sheet.
 * `head` goes under the Back button in place of the title, and stays in view with it. */
export function Sheet({ open, onClose, children, title, back = true, head }: { open: boolean; onClose: () => void; children: React.ReactNode; title?: string; back?: boolean; head?: React.ReactNode }) {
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
            {head}
          </div>
        )}
        {title && !head && <h2 className="hud-title mb-4 text-2xl">{title}</h2>}
        {children}
      </div>
    </div>
  );
}

export function Confirm({
  open, title, body, confirmLabel = "Confirm", cancelLabel = "Cancel", onConfirm, onClose, busy,
}: { open: boolean; title: string; body?: React.ReactNode; confirmLabel?: string; cancelLabel?: string; onConfirm: () => unknown; onClose: () => void; busy?: boolean }) {
  return (
    <Sheet open={open} onClose={onClose} title={title} back={false}>
      {body && <div className="mb-5 text-muted">{body}</div>}
      <div className="grid grid-cols-2 gap-3">
        <Btn className="btn-ghost" onClick={onClose}>{cancelLabel}</Btn>
        <Btn className="btn-gold" onClick={onConfirm} disabled={busy}>{confirmLabel}</Btn>
      </div>
    </Sheet>
  );
}

export function StateBadge({ state, lockedBy, noBets }: { state: string; lockedBy?: string | null; noBets?: boolean }) {
  const map: Record<string, [string, string]> = {
    OPEN: noBets ? ["NOT STARTED", "text-muted"] : ["BETS OPEN", "text-go"],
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

/** The triangle on anything that opens and closes. It turns in place, so it never moves under your thumb. */
export function FoldArrow({ open, className = "" }: { open: boolean; className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 10 10" className={`inline-block h-2.5 w-2.5 shrink-0 transition-transform motion-reduce:transition-none ${open ? "rotate-180" : ""} ${className}`} fill="currentColor">
      <path d="M0 2h10L5 8.5z" />
    </svg>
  );
}
