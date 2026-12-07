import type { Config } from 'tailwindcss';

export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#050507',
          900: '#09090B',
          850: '#111114',
          800: '#18181B',
          700: '#27272A',
        },
        signal: {
          yellow: '#FACC15',
          amber: '#EAB308',
        },
      },
      fontFamily: {
        display: ['Archivo', 'system-ui', '-apple-system', 'sans-serif'],
        sans: ['"DM Sans"', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
    },
  },
  plugins: [],
} satisfies Config;
