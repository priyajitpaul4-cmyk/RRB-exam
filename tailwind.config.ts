import type { Config } from "tailwindcss";

/**
 * RailPrep Nexus design tokens.
 *
 * The palette stays the existing navy/sky scheme — these additions only give
 * it depth (elevation, radii, type helpers) so the UI reads as a premium
 * product without new dependencies or a rebrand.
 */
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          25: "#f6f9fd",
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
          muted: "#f6f9fd",
          dark: "#0d1b2e",
          "dark-muted": "#0a1729",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      borderRadius: {
        card: "0.9rem",
        "card-lg": "1.25rem",
      },
      boxShadow: {
        card: "0 1px 3px rgba(13,33,69,0.08), 0 4px 14px rgba(13,33,69,0.06)",
        "card-dark": "0 1px 3px rgba(0,0,0,0.4), 0 4px 14px rgba(0,0,0,0.25)",
        soft: "0 1px 2px rgba(13,33,69,0.06), 0 2px 8px rgba(13,33,69,0.05)",
        lift: "0 2px 4px rgba(13,33,69,0.08), 0 12px 28px rgba(13,33,69,0.14)",
        float: "0 8px 16px rgba(13,33,69,0.14), 0 24px 48px rgba(13,33,69,0.16)",
        "lift-dark": "0 2px 4px rgba(0,0,0,0.4), 0 12px 28px rgba(0,0,0,0.45)",
      },
      letterSpacing: {
        tightest: "-0.03em",
      },
      keyframes: {
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "fade-in": {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        "slide-down": {
          "0%": { opacity: "0", transform: "translateY(-6px)" },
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
        "fade-in": "fade-in 0.25s ease-out both",
        "slide-down": "slide-down 0.18s ease-out both",
        pulseRing: "pulseRing 2s infinite",
      },
    },
  },
  plugins: [],
};

export default config;
