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
import { EditorView } from '@codemirror/view';
import { syntaxHighlighting, HighlightStyle } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { parseThemeFromCSS, isDarkTheme, increaseSpecificity } from './theme-defaults.mjs';
import { setTheme } from '@strudel/draw';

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
 * This is required because CodeMirror 6 uses generated class names for syntax highlighting
 * @param {string} cssContent - CSS content with theme variables
 * @returns {Array} CodeMirror theme extensions [EditorView.theme, syntaxHighlighting]
 */
export function createCodeMirrorTheme(cssContent) {
  const themeSettings = parseThemeFromCSS(cssContent);
  const isDark = isDarkTheme(cssContent);
  
  // Create EditorView theme for base styles
  const editorTheme = EditorView.theme(
    {
      '&': {
        color: themeSettings.foreground,
        backgroundColor: themeSettings.background,
      },
      '.cm-gutters': {
        backgroundColor: themeSettings.gutterBackground || 'transparent',
        color: themeSettings.gutterForeground,
        border: 'none',
      },
      '.cm-content': {
        caretColor: themeSettings.caret,
      },
      '.cm-cursor, .cm-dropCursor': {
        borderLeftColor: themeSettings.caret,
      },
      '.cm-activeLineGutter': {
        backgroundColor: themeSettings.lineHighlight,
      },
      '.cm-activeLine': {
        backgroundColor: themeSettings.lineHighlight,
      },
      '&.cm-focused .cm-selectionBackground, & .cm-line::selection, & .cm-selectionLayer .cm-selectionBackground, .cm-content ::selection':
        {
          background: themeSettings.selection + ' !important',
        },
      '& .cm-selectionMatch': {
        backgroundColor: themeSettings.selectionMatch || themeSettings.selection,
      },
    },
    { dark: isDark },
  );
  
  // Create HighlightStyle for syntax highlighting
  const highlightStyles = [];
  
  // Map CSS variables to Lezer tags
  if (themeSettings['syntax-keyword']) {
    highlightStyles.push({ tag: tags.keyword, color: themeSettings['syntax-keyword'] });
  }
  if (themeSettings['syntax-string']) {
    highlightStyles.push({ tag: tags.string, color: themeSettings['syntax-string'] });
  }
  if (themeSettings['syntax-number']) {
    highlightStyles.push({ tag: tags.number, color: themeSettings['syntax-number'] });
  }
  if (themeSettings['syntax-comment']) {
    highlightStyles.push({ tag: tags.comment, color: themeSettings['syntax-comment'] });
  }
  if (themeSettings['syntax-variable']) {
    highlightStyles.push({ tag: tags.variableName, color: themeSettings['syntax-variable'] });
  }
  if (themeSettings['syntax-function']) {
    highlightStyles.push({ tag: tags.function(tags.variableName), color: themeSettings['syntax-function'] });
  }
  if (themeSettings['syntax-type']) {
    highlightStyles.push({ tag: [tags.typeName, tags.definition(tags.typeName)], color: themeSettings['syntax-type'] });
  }
  if (themeSettings['syntax-property']) {
    highlightStyles.push({ tag: tags.propertyName, color: themeSettings['syntax-property'] });
  }
  if (themeSettings['syntax-attribute']) {
    highlightStyles.push({ tag: tags.attributeName, color: themeSettings['syntax-attribute'] });
  }
  if (themeSettings['syntax-tag']) {
    highlightStyles.push({ tag: tags.tagName, color: themeSettings['syntax-tag'] });
  }
  if (themeSettings['syntax-bracket']) {
    highlightStyles.push({ tag: tags.bracket, color: themeSettings['syntax-bracket'] });
  }
  if (themeSettings['syntax-meta']) {
    highlightStyles.push({ tag: tags.meta, color: themeSettings['syntax-meta'] });
  }
  if (themeSettings['syntax-class']) {
    highlightStyles.push({ tag: tags.className, color: themeSettings['syntax-class'] });
  }
  if (themeSettings['syntax-operator']) {
    highlightStyles.push({ tag: tags.operator, color: themeSettings['syntax-operator'] });
  }
  if (themeSettings['syntax-atom']) {
    highlightStyles.push({ tag: tags.atom, color: themeSettings['syntax-atom'] });
  }
  if (themeSettings['syntax-label']) {
    highlightStyles.push({ tag: tags.labelName, color: themeSettings['syntax-label'] });
  }
  if (themeSettings['syntax-special']) {
    highlightStyles.push({ tag: tags.escape, color: themeSettings['syntax-special'] });
  }
  if (themeSettings['syntax-punctuation']) {
    highlightStyles.push({ tag: tags.punctuation, color: themeSettings['syntax-punctuation'] });
  }
  if (themeSettings['syntax-unit']) {
    highlightStyles.push({ tag: tags.unit, color: themeSettings['syntax-unit'] });
  }
  if (themeSettings['syntax-invalid']) {
    highlightStyles.push({ tag: tags.invalid, color: themeSettings['syntax-invalid'] });
  }
  
  const highlightStyle = HighlightStyle.define(highlightStyles);
  
  return [editorTheme, syntaxHighlighting(highlightStyle)];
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
    const cssWithSpecificity = increaseSpecificity(cssContent);
    
    // Clear and inject CSS
    themeStyle.textContent = ''; // Clear first
    themeStyle.textContent = cssWithSpecificity;
    
    // Parse theme variables for drawing system
    const themeSettings = parseThemeFromCSS(cssContent);
    setTheme(themeSettings);
    
    // Set dark mode class
    const isDark = isDarkTheme(cssContent);
    document.documentElement.classList.toggle('dark', isDark);
    
    return;
  }
  
  // Theme not found - warn and use default
  console.warn('Theme', name, 'not found. Available themes:', Object.keys(cssThemes).join(', '));
  if (cssThemes.strudelTheme) {
    activateTheme('strudelTheme', true);
  }
}
