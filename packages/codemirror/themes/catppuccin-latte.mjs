import { tags as t } from '@lezer/highlight';
import { createTheme } from './theme-helper.mjs';

const base = '#eff1f5';
const mantle = '#e6e9ef';
const crust = '#dce0e8';
const surface0 = '#ccd0da';
const surface1 = '#bcc0cc';
const surface2 = '#acb0be';
const overlay0 = '#9ca0b0';
const overlay1 = '#8c8fa1';
const overlay2 = '#7c7f93';
const subtext0 = '#6c6f85';
const subtext1 = '#5c5f77';
const text = '#4c4f69';
const rosewater = '#dc8a78';
const flamingo = '#dd7878';
const pink = '#ea76cb';
const mauve = '#8839ef';
const red = '#d20f39';
const maroon = '#e64553';
const peach = '#fe640b';
const yellow = '#df8e1d';
const green = '#40a02b';
const teal = '#179299';
const sky = '#04a5e5';
const sapphire = '#209fb5';
const blue = '#1e66f5';
const lavender = '#7287fd';

export const settings = {
  light: true,
  background: base,
  lineBackground: base + '99',
  foreground: text,
  muted: text + '50',
  caret: rosewater,
  selection: overlay2 + '40',
  selectionMatch: overlay2 + '30',
  gutterBackground: base,
  gutterForeground: overlay1,
  gutterActiveForeground: lavender,
  gutterBorder: 'transparent',
  lineHighlight: text + '1a',
};

export default createTheme({
  theme: 'light',
  settings: {
    background: base,
    foreground: text,
    muted: text + '50',
    caret: rosewater,
    selection: overlay2 + '40',
    selectionMatch: overlay2 + '30',
    gutterBackground: base,
    gutterForeground: overlay1,
    gutterActiveForeground: lavender,
    gutterBorder: 'transparent',
    lineHighlight: text + '1a',
  },
  styles: [
    { tag: t.keyword, color: mauve },
    { tag: [t.name, t.deleted, t.character, t.macroName], color: text },
    { tag: [t.propertyName], color: blue },
    { tag: [t.variableName], color: text },
    { tag: [t.function(t.variableName)], color: blue },
    { tag: [t.labelName], color: maroon },
    { tag: [t.color, t.constant(t.name), t.standard(t.name)], color: peach },
    { tag: [t.definition(t.name), t.separator], color: text },
    { tag: [t.className], color: yellow },
    { tag: [t.number, t.changed, t.annotation, t.modifier, t.self, t.namespace], color: peach },
    { tag: [t.typeName], color: yellow },
    { tag: [t.operator, t.operatorKeyword], color: sky },
    { tag: [t.url, t.escape, t.regexp, t.link], color: pink },
    { tag: [t.meta, t.comment], color: overlay2, fontStyle: 'italic' },
    { tag: [t.string, t.inserted, t.special(t.string)], color: green },
    { tag: [t.processingInstruction], color: rosewater },
    { tag: t.strong, fontWeight: 'bold' },
    { tag: t.emphasis, fontStyle: 'italic' },
    { tag: t.strikethrough, textDecoration: 'line-through' },
    { tag: t.link, color: blue, textDecoration: 'underline' },
    { tag: t.heading, fontWeight: 'bold', color: red },
    { tag: [t.atom, t.bool, t.special(t.variableName)], color: red },
    { tag: [t.tagName], color: mauve },
    { tag: [t.attributeName], color: yellow },
    { tag: [t.squareBracket, t.angleBracket, t.brace, t.paren], color: overlay2 },
    { tag: t.invalid, color: red, borderBottom: `1px dotted ${red}` },
  ],
});
