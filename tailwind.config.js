/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",

  content: ["./src/**/*.{js,jsx,ts,tsx}"],

  presets: [require("nativewind/preset")],

  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#000000",
          primary: "#000000",
          secondary: "#111111",
          accent: "#00E65C",
          yellow: "#FFD000",
          dark: "#0A0A0A",
          surface: "#171717",
        },

        background: {
          DEFAULT: "#FFFFFF",
          secondary: "#F8F9FA",
          dark: "#000000",
        },

        card: {
          DEFAULT: "#FFFFFF",
          dark: "#111111",
        },

        content: {
          primary: "#000000",
          secondary: "#64748B",
          muted: "#9CA3AF",
          light: "#FFFFFF",
        },

        border: {
          DEFAULT: "#E5E7EB",
          dark: "#262626",
        },

        status: {
          live: "#00E65C",
          success: "#00C853",
          danger: "#FF3333",
          warning: "#FFD000",
          info: "#2563EB",
        },
      },

      borderRadius: {
        "4xl": "32px",
        "5xl": "40px",
      },
    },
  },

  plugins: [],
};
