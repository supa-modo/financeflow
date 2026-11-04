/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: "class",
  content: ["./app/**/*.{js,jsx,ts,tsx}", "./components/**/*.{js,jsx,ts,tsx}"],
  presets: [require("nativewind/preset")],
  theme: {
    extend: {
      fontFamily: {
        sans: ["GoogleSansFlex-Regular"],
        thin: ["GoogleSansFlex-Thin"],
        extralight: ["GoogleSansFlex-ExtraLight"],
        light: ["GoogleSansFlex-Light"],
        regular: ["GoogleSansFlex-Regular"],
        medium: ["GoogleSansFlex-Medium"],
        semibold: ["GoogleSansFlex-SemiBold"],
        bold: ["GoogleSansFlex-Bold"],
        extrabold: ["GoogleSansFlex-ExtraBold"],
        black: ["GoogleSansFlex-Black"],
      },
      colors: {
        primary: "#0A66FF",
        sky: "#2FB2FF",
        ink: "#0A1430",
        muted: "#5E6778",
        line: "#E6E8EE",
        ice: "#EEF5FF",
      },
    },
  },
  plugins: [],
};
