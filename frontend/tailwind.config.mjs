/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Inter Display"', '"Inter"', 'system-ui', 'sans-serif'],
        sans: ['"Inter Display"', '"Inter"', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Consolas', 'monospace'],
      },
      colors: {
        obsidian: {
          DEFAULT: 'var(--bg-field)',
          950: '#050507',
          900: '#08080A',
          850: '#0E0E12',
          800: '#131318',
          700: '#1B1B22',
          600: '#26262E',
        },
        crimson: {
          DEFAULT: 'var(--accent-crimson)',
          bright: 'var(--accent-crimson-bright)',
          deep: 'var(--accent-crimson-deep)',
          glow: 'var(--accent-crimson-glow)',
        },
        status: {
          live: 'var(--status-live)',
        },
      },
      borderRadius: {
        pill: '999px',
        card: '20px',
        frame: '24px',
        panel: '28px',
      },
      boxShadow: {
        'hanzo-ring': '0 0 0 8px var(--ring-subtle), 12px 18px 32px rgba(0, 0, 0, 0.55)',
        'hanzo-ring-sm': '0 0 0 5px var(--ring-subtle), 0 12px 24px rgba(0, 0, 0, 0.45)',
        'hanzo-crimson': '0 0 0 8px rgba(238, 11, 31, 0.16), 0 16px 36px rgba(238, 11, 31, 0.22)',
        'hanzo-glass': '0 0 0 8px rgba(255, 255, 255, 0.045), 0 24px 60px rgba(0, 0, 0, 0.65)',
      },
      letterSpacing: {
        display: '-0.06em',
        heading: '-0.045em',
        tightish: '-0.02em',
      },
    },
  },
  plugins: [],
};
