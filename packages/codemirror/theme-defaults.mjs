/**
 * Theme Default Values & Fallback Logic
 * 
 * Provides default values for theme variables and utility functions
 * to derive missing variables from essential ones.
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
 * Extract theme variables from CSS string
 * @param {string} css - CSS content with :root {} variables
 * @returns {Object} Parsed theme variables
 */
export function parseThemeVariables(css) {
  const variables = {};
  
  // Match all CSS variables in :root block
  const rootMatch = css.match(/:root\s*\{([^}]+)\}/);
  if (!rootMatch) {
    console.warn('No :root block found in theme CSS');
    return variables;
  }
  
  const rootContent = rootMatch[1];
  const varRegex = /--([a-zA-Z0-9-]+)\s*:\s*([^;]+?)(?:\s+!important)?;/g;
  
  let match;
  while ((match = varRegex.exec(rootContent)) !== null) {
    const [, name, value] = match;
    variables[name] = value.trim();
  }
  
  return variables;
}

/**
 * Apply fallback values for missing variables
 * @param {Object} variables - Parsed variables from theme
 * @returns {Object} Variables with fallbacks applied
 */
export function applyFallbacks(variables) {
  const result = { ...defaultThemeVariables };
  
  // Override with provided variables
  for (const [key, value] of Object.entries(variables)) {
    result[key] = value;
  }
  
  // Derive missing variables from essential ones
  if (!variables.selectionMatch && variables.selection) {
    // Make selectionMatch a dimmer version of selection
    result.selectionMatch = adjustAlpha(variables.selection, 0.2);
  }
  
  if (!variables.lineBackground && variables.background) {
    // Make lineBackground slightly transparent version of background
    result.lineBackground = adjustAlpha(variables.background, 0.6);
  }
  
  if (!variables.gutterForeground && variables.foreground) {
    // Make gutterForeground a dimmer version of foreground
    result.gutterForeground = adjustAlpha(variables.foreground, 0.4);
  }
  
  // Derive syntax colors from essential syntax colors
  const syntaxFallbacks = {
    'syntax-number': variables['syntax-string'] || result['syntax-string'],
    'syntax-variable': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-function': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-type': variables['syntax-string'] || result['syntax-string'],
    'syntax-property': variables['syntax-variable'] || variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-attribute': variables['syntax-property'] || variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-tag': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-operator': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-atom': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-label': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-special': variables.foreground || result.foreground,
    'syntax-bracket': variables.foreground || result.foreground,
    'syntax-meta': variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-class': variables['syntax-type'] || variables['syntax-keyword'] || result['syntax-keyword'],
    'syntax-invalid': variables.foreground || result.foreground,
    'syntax-unit': variables['syntax-number'] || variables['syntax-string'] || result['syntax-string'],
    'syntax-punctuation': variables.foreground || result.foreground,
  };
  
  // Apply syntax fallbacks only if not already defined
  for (const [key, fallback] of Object.entries(syntaxFallbacks)) {
    if (!variables[key]) {
      result[key] = fallback;
    }
  }
  
  return result;
}

/**
 * Adjust alpha channel of a color
 * @param {string} color - CSS color value
 * @param {number} alpha - Alpha value (0-1)
 * @returns {string} Color with adjusted alpha
 */
function adjustAlpha(color, alpha) {
  // Handle rgba
  const rgbaMatch = color.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*[\d.]+)?\)/);
  if (rgbaMatch) {
    const [, r, g, b] = rgbaMatch;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  
  // Handle hex colors
  const hexMatch = color.match(/^#([0-9a-fA-F]{6})$/);
  if (hexMatch) {
    const hex = hexMatch[1];
    const r = parseInt(hex.substr(0, 2), 16);
    const g = parseInt(hex.substr(2, 2), 16);
    const b = parseInt(hex.substr(4, 2), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  
  // Handle 3-digit hex
  const hex3Match = color.match(/^#([0-9a-fA-F]{3})$/);
  if (hex3Match) {
    const hex = hex3Match[1];
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
  
  // If we can't parse it, return as-is
  return color;
}

/**
 * Parse theme from CSS and return object for drawing system
 * @param {string} css - CSS content
 * @returns {Object} Theme object with all variables
 */
export function parseThemeFromCSS(css) {
  const parsed = parseThemeVariables(css);
  const withFallbacks = applyFallbacks(parsed);
  return withFallbacks;
}

/**
 * Check if theme is light or dark based on CSS content
 * @param {string} css - CSS content
 * @returns {boolean} true if dark theme, false if light
 */
export function isDarkTheme(css) {
  // Check for explicit light theme marker
  if (css.includes('/* light */') || css.includes('/* theme: light */')) {
    return false;
  }
  
  // Try to detect from background color
  const variables = parseThemeVariables(css);
  if (variables.background) {
    const bg = variables.background;
    
    // Simple heuristic: check if background is "dark"
    const hexMatch = bg.match(/^#([0-9a-fA-F]{6})$/);
    if (hexMatch) {
      const hex = hexMatch[1];
      const r = parseInt(hex.substr(0, 2), 16);
      const g = parseInt(hex.substr(2, 2), 16);
      const b = parseInt(hex.substr(4, 2), 16);
      const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return luminance < 0.5; // Dark if luminance < 50%
    }
  }
  
  // Default to dark
  return true;
}

