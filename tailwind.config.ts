import type { Config } from "tailwindcss";

// Race HUD theme tokens (from the design canvas). Change colours here,
// or in globals.css for the ones that change with the mode.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bg: "rgb(var(--bg) / <alpha-value>)",
        panel: "rgb(var(--panel) / <alpha-value>)",
        card: "rgb(var(--card) / <alpha-value>)",
        cardhi: "rgb(var(--cardhi) / <alpha-value>)",
        line: "rgb(var(--line) / <alpha-value>)",
        line2: "rgb(var(--line2) / <alpha-value>)",
        ink: "#F4F3FF",
        muted: "rgb(var(--muted) / <alpha-value>)",
        nav: "rgb(var(--nav) / <alpha-value>)",
        dim: "#6E6BA8",
        gold: "rgb(var(--gold) / <alpha-value>)",
        medal: "#FFD23D", // 1st place, whatever the mode
        pink: "#FF3D8B",
        pinksoft: "#FFB3D0",
        go: "#3DFFA0",
        cyan: "#3DE0FF",
        hot: "#FF4B3E",
        orange: "#FF9A55",
        violet: "#A98BFF",
      },
      fontFamily: {
        display: ["'Russo One'", "system-ui", "sans-serif"],
        sans: ["Inter", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
