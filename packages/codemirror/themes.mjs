// CSS-based themes (new system)
import strudelThemeCSS from './themes/strudel-theme.css?raw';
import algoboyCSS from './themes/algoboy.css?raw';
import androidstudioCSS from './themes/androidstudio.css?raw';
import archBtwCSS from './themes/archBtw.css?raw';
import atomoneCSS from './themes/atomone.css?raw';
import auraCSS from './themes/aura.css?raw';
import bbeditCSS from './themes/bbedit.css?raw';
import blackscreenCSS from './themes/blackscreen.css?raw';
import bluescreenCSS from './themes/bluescreen.css?raw';
import bluescreenlightCSS from './themes/bluescreenlight.css?raw';
import CutiePiCSS from './themes/CutiePi.css?raw';
import darculaCSS from './themes/darcula.css?raw';
import draculaCSS from './themes/dracula.css?raw';
import duotoneDarkCSS from './themes/duotoneDark.css?raw';
import eclipseCSS from './themes/eclipse.css?raw';
import fruitDawCSS from './themes/fruitDaw.css?raw';
import githubDarkCSS from './themes/githubDark.css?raw';
import githubLightCSS from './themes/githubLight.css?raw';
import greenTextCSS from './themes/green-text.css?raw';
import gruvboxDarkCSS from './themes/gruvboxDark.css?raw';
import gruvboxLightCSS from './themes/gruvboxLight.css?raw';
import materialDarkCSS from './themes/materialDark.css?raw';
import materialLightCSS from './themes/materialLight.css?raw';
import monokaiCSS from './themes/monokai.css?raw';
import noctisLilacCSS from './themes/noctisLilac.css?raw';
import nordCSS from './themes/nord.css?raw';
import redTextCSS from './themes/red-text.css?raw';
import solarizedDarkCSS from './themes/solarizedDark.css?raw';
import solarizedLightCSS from './themes/solarizedLight.css?raw';
import sonicPinkCSS from './themes/sonic-pink.css?raw';
import sublimeCSS from './themes/sublime.css?raw';
import teletextCSS from './themes/teletext.css?raw';
import tokyoNightCSS from './themes/tokyoNight.css?raw';
import tokyoNightDayCSS from './themes/tokyoNightDay.css?raw';
import tokyoNightStormCSS from './themes/tokioNightStorm.css?raw';
import vscodeDarkCSS from './themes/vscodeDark.css?raw';
import vscodeLightCSS from './themes/vscodeLight.css?raw';
import whitescreenCSS from './themes/whitescreen.css?raw';
import xcodeLightCSS from './themes/xcodeLight.css?raw';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { EditorView } from '@codemirror/view';
import { isDarkTheme, increaseSpecificity } from './theme-defaults.mjs';
import './theme-base.css';

// CSS-based themes (new system) - store as CSS strings
export const cssThemes = {
  strudelTheme: strudelThemeCSS,
  algoboy: algoboyCSS,
  androidstudio: androidstudioCSS,
  archBtw: archBtwCSS,
  atomone: atomoneCSS,
  aura: auraCSS,
  bbedit: bbeditCSS,
  blackscreen: blackscreenCSS,
  bluescreen: bluescreenCSS,
  bluescreenlight: bluescreenlightCSS,
  CutiePi: CutiePiCSS,
  darcula: darculaCSS,
  dracula: draculaCSS,
  duotoneDark: duotoneDarkCSS,
  eclipse: eclipseCSS,
  fruitDaw: fruitDawCSS,
  githubDark: githubDarkCSS,
  githubLight: githubLightCSS,
  greenText: greenTextCSS,
  gruvboxDark: gruvboxDarkCSS,
  gruvboxLight: gruvboxLightCSS,
  materialDark: materialDarkCSS,
  materialLight: materialLightCSS,
  monokai: monokaiCSS,
  noctisLilac: noctisLilacCSS,
  nord: nordCSS,
  redText: redTextCSS,
  solarizedDark: solarizedDarkCSS,
  solarizedLight: solarizedLightCSS,
  sonicPink: sonicPinkCSS,
  sublime: sublimeCSS,
  teletext: teletextCSS,
  tokyoNight: tokyoNightCSS,
  tokyoNightDay: tokyoNightDayCSS,
  tokyoNightStorm: tokyoNightStormCSS,
  vscodeDark: vscodeDarkCSS,
  vscodeLight: vscodeLightCSS,
  whitescreen: whitescreenCSS,
  xcodeLight: xcodeLightCSS,
};

/**
 * Create a CodeMirror theme extension from CSS variables
 * This includes both base editor styles (via EditorView.theme) and syntax highlighting
 * @param {string} cssContent - CSS content with theme variables (unused, kept for API compatibility)
 * @returns {Array} CodeMirror theme extensions [EditorView.theme, syntaxHighlighting]
 */
export function createCodeMirrorTheme(cssContent) {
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
    
    // Increase specificity to ensure proper override without !important
    // Uses html:root instead of :root for higher specificity
    const cssWithSpecificity = cssContent; //increaseSpecificity(cssContent);
    
    // Clear and inject CSS
    themeStyle.textContent = ''; // Clear first
    themeStyle.textContent = cssWithSpecificity;
    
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
