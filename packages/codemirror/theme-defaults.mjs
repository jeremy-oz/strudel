/**
 * Theme Default Values & Utilities
 * 
 * Provides default theme variable values (for reference) and utility functions
 * for theme management.
 */

// Default values based on strudel-theme
export const defaultThemeVariables = {
  // Essential UI variables
  background: '#222',
  foreground: '#fff',
  caret: '#ffcc00',
  selection: 'rgba(128, 203, 196, 0.5)',
  
  // Derived UI variables
  lineBackground: '#22222299',
  selectionMatch: '#036dd626',
  lineHighlight: '#00000050',
  gutterBackground: 'transparent',
  gutterForeground: '#8a919966',
  
  // Essential syntax variables
  'syntax-keyword': '#c792ea',
  'syntax-string': '#c3e88d',
  'syntax-comment': '#7d8799',
  
  // Derived syntax variables
  'syntax-atom': '#89ddff',
  'syntax-label': '#89ddff',
  'syntax-operator': '#89ddff',
  'syntax-special': '#eeffff',
  'syntax-type': '#c3e88d',
  'syntax-number': '#c3e88d',
  'syntax-function': '#82aaff',
  'syntax-variable': '#c792ea',
  'syntax-tag': '#c3e88d',
  'syntax-bracket': '#525154',
  'syntax-meta': '#ffcb6b',
  'syntax-attribute': '#c792ea',
  'syntax-property': '#c792ea',
  'syntax-class': '#decb6b',
  'syntax-invalid': '#ffffff',
  'syntax-unit': '#82aaff',
  'syntax-punctuation': '#82aaff',
  
  // Typography (optional)
  'font-family': 'monospace',
  'font-size': '18px',
  'line-height': '1.5',
};

/**
 * Increase CSS specificity by using html instead of :root
 * html has higher specificity than :root, ensuring proper override
 * @param {string} css - CSS content with :root {} variables
 * @returns {string} CSS with :root replaced by html
 */
export function increaseSpecificity(css) {
  // Replace :root with html (more specific selector)
  // Also add html:root for even higher specificity
  return css.replace(/:root\s*\{/g, 'html:root {');
}

/**
 * Check if theme is light or dark
 * Reads the --lightDark CSS variable from the DOM
 * @returns {boolean} true if dark theme, false if light
 */
export function isDarkTheme(css) {
  if (typeof window === 'undefined') {
    return true; // Default to dark in SSR
  }
  
  const lightDark = getComputedStyle(document.documentElement)
    .getPropertyValue('--lightDark')
    .trim()
    .toLowerCase();
  
  // Default to 'dark' if variable is not set or empty
  return lightDark !== 'dark';
}

