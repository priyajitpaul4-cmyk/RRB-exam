import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          50: "#eef4fb",
          100: "#d9e6f6",
          200: "#b3cdee",
          300: "#7fa9e0",
          400: "#4a7fce",
          500: "#2a5cb0",
          600: "#1c4791",
          700: "#173a76",
          800: "#122d5c",
          900: "#0d2145",
          950: "#081630",
        },
        sky: {
          450: "#1ea7e8",
        },
        surface: {
          light: "#ffffff",
          dark: "#0d1b2e",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 3px rgba(13,33,69,0.08), 0 4px 14px rgba(13,33,69,0.06)",
        "card-dark": "0 1px 3px rgba(0,0,0,0.4), 0 4px 14px rgba(0,0,0,0.25)",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseRing: {
          "0%": { boxShadow: "0 0 0 0 rgba(14,165,233,0.45)" },
          "70%": { boxShadow: "0 0 0 12px rgba(14,165,233,0)" },
          "100%": { boxShadow: "0 0 0 0 rgba(14,165,233,0)" },
        },
      },
      animation: {
        "fade-up": "fade-up 0.35s ease-out both",
        pulseRing: "pulseRing 2s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
