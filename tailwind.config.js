/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./index.html", "./src/**/*.js"],
  theme: {
    extend: {
      colors: {
        paper: "#f4f1ea",
        ink: "#1c1917",
        copper: "#9a3412",
        moss: "#1f2933",
      },
      fontFamily: {
        sans: ["Segoe UI", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["Cascadia Code", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"],
      },
      boxShadow: {
        card: "0 1px 0 rgba(28, 25, 23, 0.06)",
      },
    },
  },
  plugins: [],
};
