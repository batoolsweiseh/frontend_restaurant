import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          dark: "#141414",
          "dark-hover": "#2a2a2a",
          deep: "#0d0d0d",
          light: "#9aaf69",
          "light-soft": "#eef0e6",
          cream: "#faf7f0",
          surface: "#fffdf9",
          muted: "#f2ede2",
          border: "#dfd7c5",
          sage: "#4d4a44",
          gold: "#b9934c",
          "gold-soft": "#f3ead6",
        },
      },
      borderRadius: {
        box: "12px",
        card: "18px",
        pill: "22px",
      },
      fontFamily: {
        sans: ["Tahoma", "Arial", "sans-serif"],
        luxury: ["Georgia", "Times New Roman", "serif"],
      },
      boxShadow: {
        soft: "0 18px 48px rgba(20, 20, 20, 0.08)",
        card: "0 4px 18px rgba(20, 20, 20, 0.05)",
      },
    },
  },
  plugins: [],
};

export default config;
