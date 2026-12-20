import type { CapacitorConfig } from "@capacitor/cli";

// Same pattern as Rogha: the native shell loads the deployed web app.
// Set CAP_SERVER_URL to your deployed URL before `npx cap sync`.
const serverUrl = process.env.CAP_SERVER_URL || "https://mk.dylanwalsh.ie";

const config: CapacitorConfig = {
  appId: "ie.dylanwalsh.kartnight",
  appName: "Kart Night",
  webDir: "public",
  backgroundColor: "#0B0B1A",
  server: {
    url: serverUrl,
    cleartext: false,
    allowNavigation: ["mk.dylanwalsh.ie", "*.mk.dylanwalsh.ie", "*.vercel.app", "*.clerk.accounts.dev", "*.clerk.dev", "*.clerk.com"],
  },
};

export default config;
