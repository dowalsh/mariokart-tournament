import type { Config } from "tailwindcss";

// Race HUD theme tokens (from the design canvas). Change colours here.
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      keyframes: { pop: { "0%": { transform: "scale(0.6)", opacity: "0" }, "65%": { transform: "scale(1.06)", opacity: "1" }, "100%": { transform: "scale(1)" } } },
      animation: { pop: "pop 220ms ease-out" },
      colors: {
        bg: "#0B0B1A",
        panel: "#14143A",
        card: "#17173A",
        cardhi: "#241238",
        line: "#2C2C66",
        line2: "#4A4A8A",
        ink: "#F4F3FF",
        muted: "#A9A6D8",
        dim: "#6E6BA8",
        gold: "#FFD23D",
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
