/**
 * Theme Utilities
 * 
 * Helper functions for reading theme values from CSS variables.
 * Useful for canvas/WebGL operations that can't use CSS directly.
 */

/**
 * Default theme values (fallback if CSS variables aren't set or if themes
 *   are not available)
 */
const defaults = {
  '--st-light-dark': 'dark',
  '--st-foreground': '#fff',
  '--st-background': '#222',
  '--st-caret': '#ffcc00',
  '--st-selection': 'rgba(128, 203, 196, 0.5)',
  '--st-line-background': '#22222299',
  '--st-line-highlight': '#00000050',
  '--st-gutter-background': 'transparent',
  '--st-gutter-foreground': '#8a919966',
  '--st-keyword': '#c792ea',
  '--st-name': '#c792ea',
  '--st-literal': '#c3e88d',
  '--st-mini-notation': '#c3e88d',
  '--st-operator': '#89ddff',
  '--st-punctuation': '#82aaff',
  '--st-comment': '#7d8799',
  '--st-meta': '#ffcb6b',
  '--st-accent': '#ffcc00',
  '--st-success': '#a0f9b5',
  '--st-warning': '#f5f3b8',
  '--st-error': '#ff9999',
  '--st-border': '#00000050',
  '--st-hover': 'rgba(255, 255, 255, 0.8)',
  '--st-scrollbar-thumb': '#8a919966',
  '--st-scrollbar-track': '#22222299'
};
const wellDefinedVars = Object.keys(defaults);

/**
 * Read a CSS variable from :root
 * @param {string} name - Variable name (with or without leading --)
 * @param {Element | undefined} [context] - Context element to read from
 *   (defaults to document.documentElement if not provided)
 * @returns {string} Computed value, or empty string if not found
 */
export function getThemeVar(name, context = undefined) {
  if (typeof window === 'undefined') {
    // No DOM, fall back to defaults
    const key = name.replace(/^--/, '');
    return defaults[key] || '';
  }
  
  return getComputedStyle(context || document.documentElement)
    .getPropertyValue(name)
    .trim();
}

/**
 * Get all standard theme colors as an object
 * Reads CSS variables from DOM, falls back to defaults if theme is not available
 * @returns {Object} Theme colors { background, foreground, caret, ... }
 */
export function getThemeVars(context = undefined) {
  if (typeof window === 'undefined') {
    // No DOM, fall back to defaults
    return { ...defaults };
  }
  
  return wellDefinedVars.reduce((acc, key) => {
    const value = getThemeVar(key, context);  
    acc[key] = value || defaults[key];
    return acc;
  }, {});
}

/**
 * Check if the current theme is dark
 * Reads the --st-light-dark CSS variable from :root
 * @returns {boolean} true if dark theme, false if light
 */
export function isDarkTheme() {
  if (typeof window === 'undefined') {
    // No DOM, fall back to defaults
    return true;
  }
  
  const lightDark = getThemeVar('--st-light-dark')
    .toLowerCase()
    .replace(/['"]/g, ''); // Remove quotes if present
  
  // 'light' means light theme, anything else (including empty/dark) means dark
  return lightDark !== 'light';
}
