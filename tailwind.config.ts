import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        space: {
          900: '#05070f',
        },
        neon: {
          pink: '#ff3d8b',
          cyan: '#37d5ff',
          lime: '#9ef01a',
          amber: '#ffc247',
          violet: '#8b7bff',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Sora', 'Segoe UI', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px rgba(55, 213, 255, 0.28)',
        panel: '0 24px 60px -30px rgba(0, 0, 0, 0.95), 0 2px 0 0 rgba(255, 255, 255, 0.04) inset',
        raised: '0 40px 90px -40px rgba(0, 0, 0, 1), 0 1px 0 0 rgba(255, 255, 255, 0.06) inset',
      },
      letterSpacing: {
        tightest: '-0.035em',
      },
      keyframes: {
        fadeUp: {
          from: { opacity: '0', transform: 'translateY(14px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.6s cubic-bezier(0.22, 1, 0.36, 1) both',
      },
    },
  },
  plugins: [],
};

export default config;
