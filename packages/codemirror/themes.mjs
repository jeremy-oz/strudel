import baseTheme from './themes/base-theme.css?raw';
import strudelTheme from './themes/strudel-theme.css?raw';
import admiral from './themes/admiral.css?raw';
import algoboy from './themes/algoboy.css?raw';
import androidstudio from './themes/androidstudio.css?raw';
import archBtw from './themes/archBtw.css?raw';
import atomone from './themes/atomone.css?raw';
import aura from './themes/aura.css?raw';
import bbedit from './themes/bbedit.css?raw';
import blackscreen from './themes/blackscreen.css?raw';
import bluescreen from './themes/bluescreen.css?raw';
import bluescreenlight from './themes/bluescreenlight.css?raw';
import CutiePi from './themes/CutiePi.css?raw';
import darcula from './themes/darcula.css?raw';
import dracula from './themes/dracula.css?raw';
import duotoneDark from './themes/duotoneDark.css?raw';
import eclipse from './themes/eclipse.css?raw';
import epaper from './themes/epaper.css?raw';
import fruitDaw from './themes/fruitDaw.css?raw';
import githubDark from './themes/githubDark.css?raw';
import githubLight from './themes/githubLight.css?raw';
import greenText from './themes/green-text.css?raw';
import gruvboxDark from './themes/gruvboxDark.css?raw';
import gruvboxLight from './themes/gruvboxLight.css?raw';
import materialDark from './themes/materialDark.css?raw';
import materialLight from './themes/materialLight.css?raw';
import monokai from './themes/monokai.css?raw';
import noctisLilac from './themes/noctisLilac.css?raw';
import nord from './themes/nord.css?raw';
import redText from './themes/red-text.css?raw';
import solarizedDark from './themes/solarizedDark.css?raw';
import solarizedLight from './themes/solarizedLight.css?raw';
import sonicPink from './themes/sonic-pink.css?raw';
import sublime from './themes/sublime.css?raw';
import synthwave from './themes/synthwave.css?raw';
import teletext from './themes/teletext.css?raw';
import tokyoNight from './themes/tokyoNight.css?raw';
import tokyoNightDay from './themes/tokyoNightDay.css?raw';
import tokyoNightStorm from './themes/tokioNightStorm.css?raw';
import vscodeDark from './themes/vscodeDark.css?raw';
import vscodeLight from './themes/vscodeLight.css?raw';
import whitescreen from './themes/whitescreen.css?raw';
import xcodeLight from './themes/xcodeLight.css?raw';

import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';

export const themes = {
  strudelTheme,
  admiral,
  algoboy,
  androidstudio,
  archBtw,
  atomone,
  aura,
  bbedit,
  blackscreen,
  bluescreen,
  bluescreenlight,
  CutiePi,
  darcula,
  dracula,
  duotoneDark,
  eclipse,
  epaper,
  fruitDaw,
  githubDark,
  githubLight,
  greenText,
  gruvboxDark,
  gruvboxLight,
  materialDark,
  materialLight,
  monokai,
  noctisLilac,
  nord,
  redText,
  solarizedDark,
  solarizedLight,
  sonicPink,
  sublime,
  synthwave,
  teletext,
  tokyoNight,
  tokyoNightDay,
  tokyoNightStorm,
  vscodeDark,
  vscodeLight,
  whitescreen,
  xcodeLight,
};

/**
 * Create a CodeMirror theme extension for syntax highlighting
 * Base editor styles are handled by base-theme.css
 * This only defines class mappings - colors are handled by CSS
 * @returns {Array} CodeMirror theme extensions [syntaxHighlighting]
 */
export function createCodeMirrorTheme() {
  // Create HighlightStyle that maps syntax tags to well-known CSS class names
  // Colors are handled by base-theme.css and theme-specific CSS files
  const highlightStyles = [
    { tag: tags.keyword, class: 'cm-keyword' },
    { tag: tags.string, class: 'cm-string' },
    { tag: tags.number, class: 'cm-number' },
    { tag: tags.comment, class: 'cm-comment' },
    { tag: tags.variableName, class: 'cm-variable' },
    { tag: tags.function(tags.variableName), class: 'cm-function' },
    { tag: [tags.typeName, tags.definition(tags.typeName)], class: 'cm-type' },
    { tag: tags.propertyName, class: 'cm-property' },
    { tag: tags.attributeName, class: 'cm-attribute' },
    { tag: tags.tagName, class: 'cm-tag' },
    { tag: tags.bracket, class: 'cm-bracket' },
    { tag: tags.meta, class: 'cm-meta' },
    { tag: tags.className, class: 'cm-class' },
    { tag: tags.operator, class: 'cm-operator' },
    { tag: tags.atom, class: 'cm-atom' },
    { tag: tags.labelName, class: 'cm-label' },
    { tag: tags.escape, class: 'cm-special' },
    { tag: tags.punctuation, class: 'cm-punctuation' },
    { tag: tags.unit, class: 'cm-unit' },
    { tag: tags.invalid, class: 'cm-invalid' },
  ];
  
  const highlightStyle = HighlightStyle.define(highlightStyles);
  
  return [syntaxHighlighting(highlightStyle)];
}

let currentTheme,
  themeStyle,
  baseThemeStyle,
  styleID = 'strudel-theme-vars',
  baseStyleID = 'strudel-base-theme';

export function initTheme(theme) {
  // Load base theme CSS (only once)
  if (!baseThemeStyle || !document.getElementById(baseStyleID)) {
    const existing = document.getElementById(baseStyleID);
    if (existing) {
      existing.remove();
    }
    baseThemeStyle = document.createElement('style');
    baseThemeStyle.id = baseStyleID;
    baseThemeStyle.textContent = baseTheme;
    document.head.append(baseThemeStyle);
  }
  
  // Remove existing theme style if present to ensure clean slate
  const existing = document.getElementById(styleID);
  if (existing) {
    existing.remove();
  }
  
  // Create new style element for theme-specific CSS
  themeStyle = document.createElement('style');
  themeStyle.id = styleID;
  // Append to end of head to ensure it has priority over base theme
  document.head.append(themeStyle);
  
  // Force activation by resetting currentTheme
  // This ensures the theme is applied even if it was "active" before
  currentTheme = null;
  activateTheme(theme);
}


/**
 * Check if theme is light or dark
 * Reads the --lightDark CSS variable from the DOM
 * @returns {boolean} true if dark theme, false if light
 */
function isDarkTheme() {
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


export function activateTheme(name, force = false) {
  // Skip if already active (unless forced)
  if (!force && currentTheme === name) {
    return;
  }
  currentTheme = name;
  
  // Ensure themeStyle element exists (safety check)
  if (!themeStyle || !document.getElementById(styleID)) {
    console.warn('Theme style element not initialized, creating now...');
    // Create the style element directly here to avoid recursion
    const existing = document.getElementById(styleID);
    if (existing) {
      existing.remove();
    }
    themeStyle = document.createElement('style');
    themeStyle.id = styleID;
    document.head.append(themeStyle);
  }
  
  // Check if this is a CSS-based theme (new system)
  if (themes[name]) {
    const cssContent = themes[name];
    
    // Clear and inject CSS
    themeStyle.textContent = ''; // Clear first
    themeStyle.textContent = cssContent;
    
    // Set dark mode class
    const isDark = isDarkTheme();
    document.documentElement.classList.toggle('dark', isDark);
    
    return;
  }
  
  // Theme not found - warn and use default
  console.warn('Theme', name, 'not found. Available themes:', Object.keys(themes).join(', '));
  if (themes.strudelTheme) {
    activateTheme('strudelTheme', true);
  }
}
