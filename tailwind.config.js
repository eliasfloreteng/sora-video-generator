/** @type {import('tailwindcss').Config} */
export default {
  content: ["./public/**/*.{html,js}", "./server/**/*.{ts,js}"],
  theme: {
    extend: {
      colors: {
        primary: "#10a37f",
        secondary: "#1a7f64",
      },
    },
  },
  plugins: [],
}
