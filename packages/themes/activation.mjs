/**
 * Theme Activation
 * 
 * Handles injecting theme CSS into the DOM and switching themes.
 */

import { themes, baseTheme, defaultTheme } from './registry.mjs';
import { isDarkTheme } from './utils.mjs';

// Style element IDs
const BASE_STYLE_ID = 'strudel-base-theme';
const THEME_STYLE_ID = 'strudel-theme-vars';

// State
let currentTheme = null;
let baseStyleElement = null;
let themeStyleElement = null;

/**
 * Get or create a style element by ID
 * @param {string} id - Element ID
 * @returns {HTMLStyleElement}
 */
function getOrCreateStyleElement(id) {
  let element = document.getElementById(id);
  if (!element) {
    element = document.createElement('style');
    element.id = id;
    document.head.append(element);
  }
  return element;
}

/**
 * Activate a theme by name
 * Injects the theme's CSS variables into the DOM
 * @param {string} themeName - Theme name from registry
 * @param {boolean} [force=false] - Force re-activation even if already active
 */
export function activateTheme(themeName = defaultTheme, force = false) {
  if (typeof window === 'undefined') {
    // No DOM, just pretend!
    currentTheme = themeName;
    return;
  }
  
  // Inject base theme CSS (only once)
  if (!baseStyleElement || !document.getElementById(BASE_STYLE_ID)) {
    baseStyleElement = getOrCreateStyleElement(BASE_STYLE_ID);
    baseStyleElement.textContent = baseTheme;
  }

  // Create/get theme style element
  themeStyleElement = getOrCreateStyleElement(THEME_STYLE_ID);

  // Skip if already active (unless forced)
  if (!force && currentTheme === themeName) {
    return;
  }
  
  // Look up theme CSS
  const themeCss = themes[themeName];
  if (!themeCss) {
    const available = Object.keys(themes).join(', ') || '(none registered)';
    console.warn(`@strudel/themes: Theme '${themeName}' not found. Available: ${available}`);

    if (themeName === defaultTheme) {
      console.error('@strudel/themes: Default theme missing.');
      return
    }
    activateTheme(defaultTheme, true);
    return;
  }
  
  // Inject theme CSS
  currentTheme = themeName;
  themeStyleElement.textContent = themeCss;
  
  // Update dark mode class for Tailwind compatibility
  const dark = isDarkTheme();
  document.documentElement.classList.toggle('dark', dark);
}

/**
 * Get the currently active theme name
 * @returns {string|null} Current theme name, or null if not initialized
 */
export function getCurrentTheme() {
  return currentTheme;
}
