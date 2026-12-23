"use client";
import Link, { useLinkStatus } from "next/link";
import { useRef, useState } from "react";
import { refreshed } from "@/lib/client";

/** A quick ring in the current text colour. Sized by the text around it. */
export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden
      className={`inline-block h-[1.25em] w-[1.25em] animate-spin rounded-full border-[3px] border-current border-t-transparent [animation-duration:600ms] ${className}`}
    />
  );
}

export function Loading({ children = "Loading…" }: { children?: React.ReactNode }) {
  return (
    <p role="status" className="flex items-center justify-center gap-3 p-6 text-muted">
      <Spinner className="text-gold" />
      {children}
    </p>
  );
}

/** Tracks async work: `wrap(fn)` is pending until fn finishes and the screen has the new data. */
export function usePending() {
  const [pending, setPending] = useState(false);
  const running = useRef(false); // set at once, so a second tap before the re-render does nothing
  async function wrap(work: () => unknown) {
    if (running.current) return;
    const p = work();
    if (!(p instanceof Promise)) return;
    running.current = true;
    setPending(true);
    try {
      await p;
      await refreshed();
    } finally {
      running.current = false;
      setPending(false);
    }
  }
  return [pending, wrap] as const;
}

/** The label stays in place (hidden) under the spinner, so the button doesn't change size. */
function Spinning({ on, children }: { on: boolean; children: React.ReactNode }) {
  return (
    <>
      <span className={on ? "contents [visibility:hidden]" : "contents"}>{children}</span>
      {on && (
        <span className="absolute inset-0 flex items-center justify-center">
          <Spinner />
        </span>
      )}
    </>
  );
}

type BtnProps = Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> & {
  onClick?: (e: React.MouseEvent<HTMLButtonElement>) => unknown;
  /** Spin for work the button didn't start itself, such as a form's submit. */
  busy?: boolean;
};

/** A button that spins, and can't be pressed twice, while the promise its onClick returns is pending. */
export function Btn({ onClick, busy = false, disabled, className = "", children, ...rest }: BtnProps) {
  const [pending, wrap] = usePending();
  const on = pending || busy;
  return (
    <button
      {...rest}
      className={`relative transition-transform active:scale-95 ${className}`}
      disabled={disabled || on}
      aria-busy={on}
      onClick={onClick && ((e) => wrap(() => onClick(e)))}
    >
      <Spinning on={on}>{children}</Spinning>
    </button>
  );
}

function LinkLabel({ children }: { children: React.ReactNode }) {
  return <Spinning on={useLinkStatus().pending}>{children}</Spinning>;
}

/** A link that looks like a button, and spins until the next page is ready. */
export function LinkBtn({ className = "", children, ...rest }: React.ComponentProps<typeof Link>) {
  return (
    <Link {...rest} className={`relative transition-transform active:scale-95 ${className}`}>
      <LinkLabel>{children}</LinkLabel>
    </Link>
  );
}
