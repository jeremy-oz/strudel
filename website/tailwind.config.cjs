/** @type {import('tailwindcss').Config} */

const defaultTheme = require('tailwindcss/defaultTheme');

module.exports = {
  darkMode: 'class',
  content: [
    './src/**/*.{astro,html,js,jsx,md,mdx,svelte,ts,tsx,vue}',
    '../packages/react/src/**/*.{html,js,jsx,md,mdx,ts,tsx}',
  ],
  theme: {
    extend: {
      keyframes: {
        train: {
          '0%': { transform: 'translateX(-100%)' },
          '100%': { transform: 'translateX(100%)' },
        },
      },
      animation: {
        train: 'train 2s linear infinite',
      },
      colors: {
        // codemirror-theme settings
        background: 'var(--st-background)',
        lineBackground: 'var(--st-line-background)',
        foreground: 'var(--st-foreground)',
        muted: 'var(--st-muted)',
        caret: 'var(--st-caret)',
        selection: 'var(--st-selection)',
        selectionMatch: 'var(--st-selection-match)',
        gutterBackground: 'var(--st-gutter-background)',
        gutterForeground: 'var(--st-gutter-foreground)',
        gutterBorder: 'var(--st-gutter-border)',
        lineHighlight: 'var(--st-line-highlight)',
        // Extended UI colors
        accent: 'var(--st-accent)',
        success: 'var(--st-success)',
        warning: 'var(--st-warning)',
        error: 'var(--st-error)',
        border: 'var(--st-border)',
        hover: 'var(--st-hover)',
      },
      spacing: {
        'app-height': 'var(--app-height)',
        'app-width': 'var(--app-width)',
      },
      typography(theme) {
        return {
          DEFAULT: {
            css: {
              'code::before': {
                content: 'none', // don’t wrap code in backticks
              },
              'code::after': {
                content: 'none',
              },
              color: 'var(--st-foreground)',
              a: {
                color: 'var(--st-foreground)',
              },
              h1: {
                color: 'var(--st-foreground)',
              },
              h2: {
                color: 'var(--st-foreground)',
              },
              h3: {
                color: 'var(--st-foreground)',
              },
              h4: {
                color: 'var(--st-foreground)',
              },
              pre: {
                color: 'var(--st-foreground)',
                background: 'var(--st-background)',
              },
              code: {
                color: 'var(--st-foreground)',
              },
            },
          },
        };
      },
    },
  },
  plugins: [require('@tailwindcss/typography'), require('@tailwindcss/forms')],
};
