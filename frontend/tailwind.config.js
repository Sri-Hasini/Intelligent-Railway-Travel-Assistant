/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        railway: {
          navy: '#0f172a',
          amber: '#f59e0b',
          blue: '#1e3a8a',
        }
      }
    },
  },
  plugins: [],
}
