import type { Metadata, Viewport } from "next";
import "./globals.css";
import { clerkEnabled, fakeAuthEnabled } from "@/lib/auth";
import { Providers } from "@/components/Providers";

export const metadata: Metadata = { title: "Kart Night", description: "Charity Mario Kart betting" };
export const viewport: Viewport = { themeColor: "#0B0B1A", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const clerk = clerkEnabled();
  return (
    <html lang="en-IE">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link href="https://fonts.googleapis.com/css2?family=Russo+One&family=Inter:wght@400;600;700;800&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers clerk={clerk} fakeAuth={fakeAuthEnabled()}>{children}</Providers>
      </body>
    </html>
  );
}
