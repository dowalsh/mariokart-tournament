"use client";
import { ClerkProvider } from "@clerk/nextjs";
import { createContext, useContext } from "react";
import { SWRConfig } from "swr";
import { fetcher } from "@/lib/client";
import { ToastHost } from "./Toast";

const AuthMode = createContext<{ clerk: boolean; fakeAuth: boolean }>({ clerk: false, fakeAuth: false });
export const useAuthMode = () => useContext(AuthMode);

export function Providers({ clerk, fakeAuth, children }: { clerk: boolean; fakeAuth: boolean; children: React.ReactNode }) {
  const inner = (
    <AuthMode.Provider value={{ clerk, fakeAuth }}>
      <SWRConfig value={{ fetcher }}>
        {children}
        <ToastHost />
      </SWRConfig>
    </AuthMode.Provider>
  );
  return clerk ? <ClerkProvider>{inner}</ClerkProvider> : inner;
}
