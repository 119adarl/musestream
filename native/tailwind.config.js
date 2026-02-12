/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./src/**/*.{js,jsx,ts,tsx}",
    "./app/**/*.{js,jsx,ts,tsx}",
  ],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      colors: {
        // MuseStream brand palette (matches web)
        museum: {
          50: "#FAF8F5",
          100: "#F7F5F2",
          200: "#E8E2DB",
          300: "#D4CCC2",
          400: "#B8AEA2",
          500: "#8B7E72",
          600: "#6B5E52",
          700: "#4A3F35",
          800: "#2D2A27",
          900: "#1A1815",
        },
        accent: {
          DEFAULT: "#D4A574",
          dark: "#8B4513",
        },
        sage: {
          DEFAULT: "#6B8E6B",
          light: "#8FB88F",
        },
      },
      fontFamily: {
        sans: ["DMSans"],
        serif: ["DMSerifDisplay"],
      },
    },
  },
  plugins: [],
};
