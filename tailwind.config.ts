import type { Config } from "tailwindcss";
const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: { sans: ["Be Vietnam Pro", "Segoe UI", "Roboto", "Helvetica Neue", "Arial", "sans-serif"] },
      colors: {
        brand: { 50: "#eef4ff", 100: "#dbe7ff", 200: "#bcd2ff", 300: "#8eb3ff", 400: "#5a89fb", 500: "#3563f2", 600: "#2448d8", 700: "#1e3aaf", 800: "#1e348b", 900: "#1e2f6e" },
      },
      keyframes: {
        fadeUp: { "0%": { opacity: "0", transform: "translateY(8px)" }, "100%": { opacity: "1", transform: "translateY(0)" } },
        gradient: { "0%,100%": { backgroundPosition: "0% 50%" }, "50%": { backgroundPosition: "100% 50%" } },
      },
      animation: {
        fadeUp: "fadeUp .45s ease-out both",
        gradient: "gradient 8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
export default config;
