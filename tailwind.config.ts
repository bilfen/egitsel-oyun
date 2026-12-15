import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Derin bordo zemin (Türk bayrağı kırmızısının koyu tonu)
        space: {
          900: '#2f040c',
        },
        // Kahoot tarzı canlı vurgular; turkuaz ve altın millî paleti tamamlar.
        neon: {
          pink: '#ff3b5c',
          cyan: '#1fc8d8',
          lime: '#7ed321',
          amber: '#ffc800',
          violet: '#ff9d5c',
        },
        // Kahoot'un dört cevap rengi
        answer: {
          a: '#e21b3c',
          b: '#0e7ac4',
          c: '#d89e00',
          d: '#2e9b3e',
        },
      },
      fontFamily: {
        display: ['var(--font-display)', 'Montserrat', 'Segoe UI', 'system-ui', 'sans-serif'],
        body: ['var(--font-body)', 'Inter', 'Segoe UI', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        glow: '0 0 40px rgba(255, 200, 0, 0.3)',
        panel: '0 24px 60px -30px rgba(0, 0, 0, 0.95), 0 2px 0 0 rgba(255, 255, 255, 0.06) inset',
        raised: '0 40px 90px -40px rgba(0, 0, 0, 1), 0 1px 0 0 rgba(255, 255, 255, 0.08) inset',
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
