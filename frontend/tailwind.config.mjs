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
          /* Legacy semantic aliases remapped to VELNORA Plum & Lavender v1.0 */
          cream: '#F4F2F6',
          sand: '#EDE7F7',
          linen: '#D8CDF0',
          forest: '#30243D',
          'forest-dark': '#17121F',
          terracotta: '#6245A3',
          'terracotta-bright': '#A995DC',

          /* Official VELNORA v1.0 named tokens */
          plum: '#30243D',
          midnight: '#17121F',
          'dark-plum': '#231B30',
          royal: '#6245A3',
          'soft-violet': '#8066B8',
          lavender: '#A995DC',
          'light-lavender': '#D8CDF0',
          'ice-lavender': '#EDE7F7',
          pearl: '#F4F2F6',
          obsidian: '#211B29',
          muted: '#746D80',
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
