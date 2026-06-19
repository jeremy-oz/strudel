import { tags as t } from '@lezer/highlight';
import { createTheme } from './theme-helper.mjs';

const base = '#303446';
const mantle = '#292c3c';
const crust = '#232634';
const surface0 = '#414559';
const surface1 = '#51576d';
const surface2 = '#626880';
const overlay0 = '#737994';
const overlay1 = '#838ba7';
const overlay2 = '#949cbb';
const subtext0 = '#a5adce';
const subtext1 = '#b5bfe2';
const text = '#c6d0f5';
const rosewater = '#f2d5cf';
const flamingo = '#eebebe';
const pink = '#f4b8e4';
const mauve = '#ca9ee6';
const red = '#e78284';
const maroon = '#ea999c';
const peach = '#ef9f76';
const yellow = '#e5c890';
const green = '#a6d189';
const teal = '#81c8be';
const sky = '#99d1db';
const sapphire = '#85c1dc';
const blue = '#8caaee';
const lavender = '#babbf1';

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
