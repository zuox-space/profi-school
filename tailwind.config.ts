import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      screens: {
        "3xl": "1920px",
      },
      colors: {
        // Фирменные цвета ГБОУ Школа № 1298: #003D58 (основной), #008609 (акцент), белый.
        brand: {
          50: "#EAF2F7",
          100: "#CFE1EA",
          200: "#A7C6D6",
          300: "#74A3B9",
          400: "#356E8A",
          500: "#165B7B",
          600: "#08496A",
          700: "#003D58",
          800: "#003249",
          900: "#00263A",
        },
        accent: {
          50: "#E9F6EA",
          100: "#CBE9CD",
          200: "#A0D6A3",
          300: "#6BBF70",
          400: "#35A43D",
          500: "#008609",
          600: "#007A08",
          700: "#006507",
          800: "#004F05",
          900: "#003904",
        },
        ink: "#0B2230",
        mist: "#F4F7F9",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "Segoe UI", "system-ui", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(0,61,88,.05), 0 6px 18px -12px rgba(0,61,88,.18)",
        coin: "0 8px 20px -8px rgba(0,134,9,.55)",
      },
      borderRadius: {
        xl2: "0.85rem",
      },
    },
  },
  plugins: [],
};

export default config;
