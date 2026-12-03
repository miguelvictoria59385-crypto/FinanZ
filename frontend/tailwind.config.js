/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        finanz: {
          bg: '#0B1120',
          surface: '#111827',
          card: '#172033',
          cardHover: '#1E2942',
          primary: '#10B981',
          secondary: '#34D399',
          text: '#F8FAFC',
          muted: '#94A3B8',
          warning: '#F59E0B',
          danger: '#EF4444',
          border: 'rgba(148, 163, 184, 0.14)',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'sans-serif'],
      },
      boxShadow: {
        card: '0 4px 20px -2px rgba(2, 6, 23, 0.45)',
        modal: '0 24px 48px -12px rgba(2, 6, 23, 0.75)',
      },
      borderRadius: {
        xl2: '1rem',
      },
    },
  },
  plugins: [],
};

