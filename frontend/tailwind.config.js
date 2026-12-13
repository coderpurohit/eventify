/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'],
      },
      colors: {
        // Deep charcoal surfaces, from page background up to hovered controls
        canvas: '#0d0e12',
        surface: '#14161c',
        raised: '#1b1e26',
        line: '#262a35',
        ink: { DEFAULT: '#e8e9ee', soft: '#a4a8b6', faint: '#7a7f90' },
        // Violet / indigo accent
        brand: {
          50: '#f1efff',
          100: '#e4e0ff',
          200: '#cbc3ff',
          300: '#a89aff',
          400: '#8b77fb',
          500: '#7357f3',
          600: '#6340e6',
          700: '#5432c8',
          800: '#452ba2',
          900: '#3a2882',
        },
      },
      boxShadow: {
        card: '0 1px 0 0 rgba(255,255,255,0.03) inset, 0 10px 30px -14px rgba(0,0,0,0.7)',
        pop: '0 24px 60px -20px rgba(0,0,0,0.8)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'slide-up': 'slide-up 200ms ease-out',
      },
    },
  },
  plugins: [],
};
