/** @type {import('tailwindcss').Config} */

// Vasdol EduSphere design tokens.
// brand = Royal Blue, accent = Teal, navy = Deep Navy (sidebar + dark brand surfaces).
const royal = {
  50: '#eef4ff',
  100: '#dbe7ff',
  200: '#bed3ff',
  300: '#91b4ff',
  400: '#5d8cf7',
  500: '#356AE6',
  600: '#2957cf',
  700: '#2346a8',
  800: '#213c85',
  900: '#1f356b',
  950: '#14203f',
};
const teal = {
  50: '#e7f8f7',
  100: '#c5f0ee',
  200: '#91e1de',
  300: '#55cdc9',
  400: '#22b5b1',
  500: '#16A6A1',
  600: '#0f8481',
  700: '#106a68',
  800: '#115553',
  900: '#124745',
  950: '#042726',
};
const success = {
  50: '#e8f8f0',
  100: '#c9efdc',
  200: '#95debb',
  300: '#5cc796',
  400: '#2bb077',
  500: '#16A36A',
  600: '#0f8357',
  700: '#0e6747',
  800: '#0e523a',
  900: '#0c4331',
};
const warning = {
  50: '#fef6e9',
  100: '#fdeac8',
  200: '#fbd392',
  300: '#f5b85a',
  400: '#eeae4b',
  500: '#E9A23B',
  600: '#c57f22',
  700: '#9c5f1b',
  800: '#7d4c1c',
  900: '#683f1b',
};
const danger = {
  50: '#fdeeee',
  100: '#fbd6d6',
  200: '#f7b3b3',
  300: '#f08787',
  400: '#e86a6a',
  500: '#E05252',
  600: '#c43838',
  700: '#a32c2c',
  800: '#862828',
  900: '#702626',
};
const navy = {
  50: '#f2f5f9',
  100: '#e4eaf2',
  200: '#c8d4e4',
  300: '#a0b3cd',
  400: '#7188ab',
  500: '#4f678c',
  600: '#3b5074',
  700: '#2d3f5e',
  800: '#1f3050',
  900: '#142B4A',
  950: '#0c1c33',
};

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
        display: ['"Plus Jakarta Sans Variable"', '"Plus Jakarta Sans"', '"Inter Variable"', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        canvas: 'rgb(var(--canvas) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        elevated: 'rgb(var(--elevated) / <alpha-value>)',
        ink: 'rgb(var(--ink) / <alpha-value>)',
        muted: 'rgb(var(--muted) / <alpha-value>)',
        line: 'rgb(var(--line) / <alpha-value>)',
        brand: royal,
        navy,
        teal,
        success,
        warning,
        danger,
        // Legacy utility names keep working, now mapped to the EduSphere palette.
        sky: royal,
        indigo: navy,
        rose: danger,
        amber: warning,
        sidebar: '#142B4A',
      },
      boxShadow: {
        card: '0 1px 2px rgb(20 43 74 / 0.04), 0 8px 24px -14px rgb(20 43 74 / 0.12)',
        lift: '0 16px 40px -18px rgb(20 43 74 / 0.25)',
        pop: '0 24px 64px -20px rgb(20 43 74 / 0.35)',
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '0.875rem',
        '3xl': '1.25rem',
      },
      keyframes: {
        'fade-up': { from: { opacity: '0', transform: 'translateY(8px)' }, to: { opacity: '1', transform: 'translateY(0)' } },
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in': { from: { opacity: '0', transform: 'translateX(18px)' }, to: { opacity: '1', transform: 'translateX(0)' } },
        'pulse-ring': { '0%': { transform: 'scale(0.7)', opacity: '0.65' }, '100%': { transform: 'scale(2.4)', opacity: '0' } },
        shimmer: { '100%': { transform: 'translateX(100%)' } },
      },
      animation: {
        'fade-up': 'fade-up .35s cubic-bezier(.2,.8,.2,1) both',
        'fade-in': 'fade-in .25s ease both',
        'slide-in': 'slide-in .3s cubic-bezier(.2,.8,.2,1) both',
        'pulse-ring': 'pulse-ring 1.8s cubic-bezier(.2,.6,.4,1) infinite',
        shimmer: 'shimmer 1.6s infinite',
      },
    },
  },
  plugins: [],
};
