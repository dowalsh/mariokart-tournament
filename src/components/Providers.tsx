"use client";
import { ClerkProvider } from "@clerk/nextjs";
import { createContext, useContext } from "react";
import { SWRConfig } from "swr";
import { fetcher } from "@/lib/client";
import { ModeLook } from "./Mode";
import { ToastHost } from "./Toast";

const AuthMode = createContext<{ clerk: boolean; fakeAuth: boolean }>({ clerk: false, fakeAuth: false });
export const useAuthMode = () => useContext(AuthMode);

/** Polling stops after a failed request until a retry works, and SWR's default waits grow to minutes. Keep them at 2 to 5 s. */
function retrySoon(_err: unknown, _key: string, _config: unknown, revalidate: (o: { retryCount: number; dedupe: boolean }) => unknown, { retryCount }: { retryCount: number }) {
  setTimeout(() => revalidate({ retryCount, dedupe: true }), 2000 + Math.random() * 3000);
}

export function Providers({ clerk, fakeAuth, children }: { clerk: boolean; fakeAuth: boolean; children: React.ReactNode }) {
  const inner = (
    <AuthMode.Provider value={{ clerk, fakeAuth }}>
      <SWRConfig value={{ fetcher, onErrorRetry: retrySoon }}>
        <ModeLook />
        {children}
        <ToastHost />
      </SWRConfig>
    </AuthMode.Provider>
  );
  return clerk ? <ClerkProvider>{inner}</ClerkProvider> : inner;
}
