/**
 * Theme Activation
 * 
 * Handles injecting theme CSS into the DOM and switching themes.
 * Also manages the disable-animations class based on accessibility settings.
 */

import { themes, baseTheme, defaultTheme } from './registry.mjs';
import { isDarkTheme } from './utils.mjs';

// Style element IDs
const BASE_STYLE_ID = 'strudel-base-theme';
const THEME_STYLE_ID = 'strudel-theme-vars';

// Additional classes
const DISABLE_ANIMATIONS_CLASS = 'disable-animations';

// State
let currentTheme = null;
let baseStyleElement = null;
let themeStyleElement = null;

/**
 * Register a new theme dynamically.
 * 
 * @param {string} themeName - Name of the theme to register
 * @param {string} css - CSS string for the theme
 */
export function registerTheme(themeName, css) {
  themes[themeName] = css;
}

/**
 * Get or create a style element by ID.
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
 * Activates a theme by name
 * Injects the theme's CSS variables into the DOM
 * @param {string} themeName - Theme name from registry
 * @param {boolean} [force=false] - Force re-activation even if already active
 */
export function setTheme(themeName = defaultTheme, force = false) {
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
    setTheme(defaultTheme, true);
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
export function getTheme() {
  return currentTheme;
}

/**
 * Set the whether the disable-animations class is applied to the document root.
 * @param {boolean} disable - Whether to disable CSS animations
 */
export function setDisableAnimations(value) {
  if (typeof window === 'undefined') {
    // No DOM, just pretend!
    return;
  }
  
  document.documentElement.classList.toggle(DISABLE_ANIMATIONS_CLASS, value);
}

/**
 * Get the disable-animations class value.
 * @returns {boolean} Whether CSS animations are disabled.
 */
export function getDisableAnimations() {
  return document.documentElement.classList.contains(DISABLE_ANIMATIONS_CLASS);
}
