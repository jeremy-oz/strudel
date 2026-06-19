import { tags as t } from '@lezer/highlight';
import { createTheme } from './theme-helper.mjs';

const base = '#1e1e2e';
const mantle = '#181825';
const crust = '#11111b';
const surface0 = '#313244';
const surface1 = '#45475a';
const surface2 = '#585b70';
const overlay0 = '#6c7086';
const overlay1 = '#7f849c';
const overlay2 = '#9399b2';
const subtext0 = '#a6adc8';
const subtext1 = '#bac2de';
const text = '#cdd6f4';
const rosewater = '#f5e0dc';
const flamingo = '#f2cdcd';
const pink = '#f5c2e7';
const mauve = '#cba6f7';
const red = '#f38ba8';
const maroon = '#eba0ac';
const peach = '#fab387';
const yellow = '#f9e2af';
const green = '#a6e3a1';
const teal = '#94e2d5';
const sky = '#89dceb';
const sapphire = '#74c7ec';
const blue = '#89b4fa';
const lavender = '#b4befe';

export const settings = {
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
  theme: 'dark',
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
