import strudelTheme from './themes/strudel-theme.css?raw';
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
import { EditorView } from '@codemirror/view';

export const cssThemes = {
  strudelTheme,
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
 * Create a CodeMirror theme extension from CSS variables
 * This includes both base editor styles (via EditorView.theme) and syntax highlighting
 * @returns {Array} CodeMirror theme extensions [EditorView.theme, syntaxHighlighting]
 */
export function createCodeMirrorTheme() {
  // Create EditorView.theme extension that uses CSS variables for base editor styles
  // This ensures CodeMirror's internal theme uses CSS variables instead of hardcoded colors
  const baseTheme = EditorView.theme({
    '&': {
      color: 'var(--foreground)',
      backgroundColor: 'var(--background)',
    },
    '.cm-content': {
      caretColor: 'var(--caret)',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: 'var(--caret)',
    },
    '.cm-gutters': {
      backgroundColor: 'var(--gutterBackground, transparent)',
      color: 'var(--gutterForeground)',
      border: 'none'
    },
    '.cm-activeLine': {
      backgroundColor: 'var(--lineHighlight)',
    },
    '.cm-activeLineGutter': {
      backgroundColor: 'var(--lineHighlight)',
    },
    '&.cm-focused .cm-selectionBackground, & .cm-line::selection, & .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection': {
      background: 'var(--selection)',
    },
    '.cm-selectionMatch': {
      backgroundColor: 'var(--selectionMatch, var(--selection))',
    },
  });
  
  // Create HighlightStyle for syntax highlighting using CSS variables directly
  const highlightStyles = [
    { tag: tags.keyword, color: 'var(--syntax-keyword)' },
    { tag: tags.string, color: 'var(--syntax-string)' },
    { tag: tags.number, color: 'var(--syntax-number)' },
    { tag: tags.comment, color: 'var(--syntax-comment)' },
    { tag: tags.variableName, color: 'var(--syntax-variable)' },
    { tag: tags.function(tags.variableName), color: 'var(--syntax-function)' },
    { tag: [tags.typeName, tags.definition(tags.typeName)], color: 'var(--syntax-type)' },
    { tag: tags.propertyName, color: 'var(--syntax-property)' },
    { tag: tags.attributeName, color: 'var(--syntax-attribute)' },
    { tag: tags.tagName, color: 'var(--syntax-tag)' },
    { tag: tags.bracket, color: 'var(--syntax-bracket)' },
    { tag: tags.meta, color: 'var(--syntax-meta)' },
    { tag: tags.className, color: 'var(--syntax-class)' },
    { tag: tags.operator, color: 'var(--syntax-operator)' },
    { tag: tags.atom, color: 'var(--syntax-atom)' },
    { tag: tags.labelName, color: 'var(--syntax-label)' },
    { tag: tags.escape, color: 'var(--syntax-special)' },
    { tag: tags.punctuation, color: 'var(--syntax-punctuation)' },
    { tag: tags.unit, color: 'var(--syntax-unit)' },
    { tag: tags.invalid, color: 'var(--syntax-invalid)' },
  ];
  
  const highlightStyle = HighlightStyle.define(highlightStyles);
  
  return [baseTheme, syntaxHighlighting(highlightStyle)];
}

let currentTheme,
  themeStyle,
  styleID = 'strudel-theme-vars';
export function initTheme(theme) {
  // Remove existing style if present to ensure clean slate
  const existing = document.getElementById(styleID);
  if (existing) {
    existing.remove();
  }
  
  // Create new style element
  themeStyle = document.createElement('style');
  themeStyle.id = styleID;
  // Append to end of head to ensure it has priority over earlier styles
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
  if (cssThemes[name]) {
    const cssContent = cssThemes[name];
    
    // Clear and inject CSS
    themeStyle.textContent = ''; // Clear first
    themeStyle.textContent = cssContent;
    
    // Set dark mode class
    const isDark = isDarkTheme();
    document.documentElement.classList.toggle('dark', isDark);
    
    return;
  }
  
  // Theme not found - warn and use default
  console.warn('Theme', name, 'not found. Available themes:', Object.keys(cssThemes).join(', '));
  if (cssThemes.strudelTheme) {
    activateTheme('strudelTheme', true);
  }
}
