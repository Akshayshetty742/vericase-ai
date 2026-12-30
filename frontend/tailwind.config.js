/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#09090B',
        surface: {
          1: '#111114',
          2: '#18181B',
          3: '#222227',
        },
        brand: {
          orange: '#F97316',
          'orange-hover': '#EA580C',
        },
        signal: {
          high: '#F43F5E',
          medium: '#F59E0B',
          clean: '#10B981',
          info: '#38BDF8',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'Segoe UI', 'Roboto', 'sans-serif'],
        mono: ['JetBrains Mono', 'ui-monospace', 'SFMono-Regular', 'Consolas', 'monospace'],
      },
      boxShadow: {
        'glow-orange': '0 0 24px -6px rgba(249, 115, 22, 0.32)',
        'glow-rose': '0 0 20px -6px rgba(244, 63, 94, 0.25)',
        'glow-emerald': '0 0 20px -6px rgba(16, 185, 129, 0.25)',
      },
    },
  },
  plugins: [],
}
