import { tags as t } from '@lezer/highlight';
import { createTheme } from './theme-helper.mjs';

const base = '#24273a';
const mantle = '#1e2030';
const crust = '#181926';
const surface0 = '#363a4f';
const surface1 = '#494d64';
const surface2 = '#5b6078';
const overlay0 = '#6e738d';
const overlay1 = '#8087a2';
const overlay2 = '#939ab7';
const subtext0 = '#a5adcb';
const subtext1 = '#b8c0e0';
const text = '#cad3f5';
const rosewater = '#f4dbd6';
const flamingo = '#f0c6c6';
const pink = '#f5bde6';
const mauve = '#c6a0f6';
const red = '#ed8796';
const maroon = '#ee99a0';
const peach = '#f5a97f';
const yellow = '#eed49f';
const green = '#a6da95';
const teal = '#8bd5ca';
const sky = '#91d7e3';
const sapphire = '#7dc4e4';
const blue = '#8aadf4';
const lavender = '#b7bdf8';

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
