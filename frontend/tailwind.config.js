/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        // Primary navy — exact match to logo deep navy
        brand: {
          50:  '#f0f4fc',
          100: '#dce6f7',
          200: '#b9ceef',
          300: '#86a8e2',
          400: '#4f7dd0',
          500: '#2f5cbf',
          600: '#2248a3',
          700: '#1e3a8a', // logo navy
          800: '#162d6e',
          900: '#0f1f4d',
          950: '#0A1628', // deepest navy from logo
        },
        // Champagne gold — exact match to logo gold
        gold: {
          50:  '#fdf8ec',
          100: '#faefd0',
          200: '#f5dba0',
          300: '#efc165',
          400: '#e9aa3d',
          500: '#C9A84C', // primary logo gold
          600: '#b8922e',
          700: '#9a7424',
          800: '#7e5c1f',
          900: '#67491c',
        },
        // Navy surface variants
        navy: {
          50:  '#f0f4fc',
          100: '#dce6f7',
          200: '#b9ceef',
          300: '#86a8e2',
          400: '#4f7dd0',
          500: '#2f5cbf',
          600: '#1e3a8a',
          700: '#162d6e',
          800: '#0f1f4d',
          900: '#0A1628',
          950: '#060e1e',
        },
        // Neutral slate
        slate: {
          25: '#f9fafb',
        },
      },
      fontFamily: {
        sans:    ['Inter', 'system-ui', 'sans-serif'],
        display: ['Playfair Display', 'Georgia', 'serif'],
        mono:    ['JetBrains Mono', 'Fira Code', 'monospace'],
      },
      backgroundImage: {
        // Hero: deep navy gradient matching logo background
        'hero-gradient':  'linear-gradient(135deg, #0A1628 0%, #0f1f4d 50%, #162d6e 100%)',
        'navy-gradient':  'linear-gradient(135deg, #060e1e 0%, #0A1628 100%)',
        // Gold: champagne to bright gold matching logo
        'gold-gradient':  'linear-gradient(135deg, #b8922e 0%, #C9A84C 40%, #e9aa3d 100%)',
        'gold-shimmer':   'linear-gradient(105deg, #C9A84C 0%, #efc165 50%, #C9A84C 100%)',
        'card-gradient':  'linear-gradient(145deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.02) 100%)',
        'auth-gradient':  'linear-gradient(160deg, #0A1628 0%, #162d6e 60%, #1e3a8a 100%)',
      },
      boxShadow: {
        'xs':           '0 1px 2px 0 rgba(0,0,0,0.04)',
        'premium':      '0 1px 3px rgba(0,0,0,0.04), 0 4px 16px rgba(10,22,40,0.08)',
        'premium-md':   '0 2px 8px rgba(0,0,0,0.06), 0 8px 32px rgba(10,22,40,0.12)',
        'premium-lg':   '0 4px 16px rgba(0,0,0,0.08), 0 16px 48px rgba(10,22,40,0.16)',
        'premium-xl':   '0 8px 32px rgba(0,0,0,0.1), 0 32px 64px rgba(10,22,40,0.2)',
        'gold':         '0 4px 20px rgba(201,168,76,0.3)',
        'gold-lg':      '0 8px 40px rgba(201,168,76,0.4)',
        'navy':         '0 4px 24px rgba(10,22,40,0.25)',
        'navy-lg':      '0 8px 48px rgba(10,22,40,0.35)',
        'glow-gold':    '0 0 0 3px rgba(201,168,76,0.2)',
        'glow-navy':    '0 0 0 3px rgba(30,58,138,0.2)',
        'inner-sm':     'inset 0 1px 2px rgba(0,0,0,0.06)',
      },
      borderRadius: {
        '4xl': '1.5rem',
        '5xl': '2rem',
      },
      animation: {
        'fade-in':    'fadeIn 0.5s ease-out',
        'fade-up':    'fadeUp 0.5s ease-out',
        'float':      'float 6s ease-in-out infinite',
        'shimmer':    'shimmer 1.8s ease-in-out infinite',
        'pulse-gold': 'pulseGold 2s ease-in-out infinite',
        'spin-slow':  'spin 3s linear infinite',
      },
      keyframes: {
        fadeIn:     { from: { opacity: '0' },                              to: { opacity: '1' } },
        fadeUp:     { from: { opacity: '0', transform: 'translateY(20px)'},to: { opacity: '1', transform: 'translateY(0)' } },
        float:      { '0%,100%': { transform: 'translateY(0)' },           '50%': { transform: 'translateY(-10px)' } },
        shimmer:    { '0%': { backgroundPosition: '-200% 0' },             '100%': { backgroundPosition: '200% 0' } },
        pulseGold:  { '0%,100%': { opacity: '1' },                         '50%': { opacity: '0.6' } },
      },
    },
  },
  plugins: [],
}
