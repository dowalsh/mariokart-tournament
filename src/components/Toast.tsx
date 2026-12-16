"use client";
import { useEffect, useState } from "react";

type T = { id: number; text: string; tone: "ok" | "err" | "info" };
let push: (t: Omit<T, "id">) => void = () => {};

export const toast = {
  ok: (text: string) => push({ text, tone: "ok" }),
  err: (text: string) => push({ text, tone: "err" }),
  info: (text: string) => push({ text, tone: "info" }),
};

export function ToastHost() {
  const [items, setItems] = useState<T[]>([]);
  useEffect(() => {
    push = (t) => {
      const id = Date.now() + Math.random();
      setItems((xs) => [...xs, { ...t, id }]);
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== id)), 4000);
    };
  }, []);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className={`pointer-events-auto max-w-sm rounded-xl px-4 py-3 text-sm font-extrabold shadow-lg ${
            t.tone === "ok" ? "bg-go text-bg" : t.tone === "err" ? "bg-pink text-bg" : "bg-cyan text-bg"
          }`}
        >
          {t.text}
        </div>
      ))}
    </div>
  );
}
