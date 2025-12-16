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
  background: '#222',
  lineBackground: '#22222299',
  foreground: '#fff',
  caret: '#ffcc00',
  selection: 'rgba(128, 203, 196, 0.5)',
  selectionMatch: '#036dd626',
  lineHighlight: '#00000050',
  gutterBackground: 'transparent',
  gutterForeground: '#8a919966',
  accent: '#ffcc00',
  success: '#a0f9b5',
  warning: '#f5f3b8',
  error: '#ff9999',
  border: '#00000050',
  hover: 'rgba(255, 255, 255, 0.8)',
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
  
  const varName = name.startsWith('--') ? name : `--${name}`;
  return getComputedStyle(context || document.documentElement)
    .getPropertyValue(varName)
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
  
  const lightDark = getThemeVar('st-light-dark')
    .toLowerCase()
    .replace(/['"]/g, ''); // Remove quotes if present
  
  // 'light' means light theme, anything else (including empty/dark) means dark
  return lightDark !== 'light';
}
