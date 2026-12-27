/** @type {import('tailwindcss').Config} */
export default {
  content: ['./src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}'],
  theme: {
    extend: {
      fontFamily: {
        display: ['"Google Sans Flex"', '"Onest"', 'system-ui', 'sans-serif'],
        serif: ['"Instrument Serif"', 'Georgia', 'serif'],
        sans: ['"Onest"', '"Google Sans Flex"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace'],
      },
      colors: {
        'scene-backdrop': 'var(--scene-backdrop)',
        'overlay-ink': 'var(--overlay-ink)',
        'overlay-strong': 'var(--overlay-strong)',
        'overlay-edge': 'var(--overlay-edge)',
        'overlay-line': 'var(--overlay-line)',
        'overlay-glass': 'var(--overlay-glass)',
        'overlay-scrim': 'var(--overlay-scrim)',
        'overlay-solid': 'var(--overlay-solid)',
        'overlay-solid-ink': 'var(--overlay-solid-ink)',
        'overlay-accent': 'var(--overlay-accent)',
        velnora: {
          cream: '#FBF8F1',
          sand: '#F3ECE0',
          linen: '#EAE1D2',
          forest: '#13463A',
          'forest-dark': '#0D342B',
          terracotta: '#B57249',
          'terracotta-bright': '#C88358',
        },
        background: 'var(--background)',
        foreground: 'var(--foreground)',
      },
      backdropBlur: {
        'overlay-header': '24px',
        'overlay-form': '16px',
        'overlay-glass': '8px',
      },
      transitionTimingFunction: {
        auralis: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
};
