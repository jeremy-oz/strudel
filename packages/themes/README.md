# @strudel/themes

CSS-based theming system for Strudel.


## Creating Themes

Themes are CSS files that override CSS variables defined in `base.css`.


### Adding a New Theme

1. Create a CSS file in the `css/` directory (e.g., `myTheme.css`). (Follow camelCase naming convention to avoid code generation errors.)

2. Run `pnpm generate:registry` (in this directory) to update `registry.mjs` with your new CSS file.

3. Define CSS variables in `:root`. See `css/strudelTheme.css` for an example. Sensible defaults are provided by `base.css`.

```css
:root {
  /* Light/dark mode indicator ('light' or 'dark') */
  --st-light-dark: 'dark';

  /* Core UI Colors */
  --st-background: #282a36;
  --st-foreground: #f8f8f2;
  --st-caret: #f8f8f0;
  ...
}
```


### Well-Known Variables

These are defined in `base.css`.


#### Core UI
- `--st-light-dark` - Light/dark mode indicator ('light' or 'dark')
- `--st-background` - Background color
- `--st-foreground` - Foreground color
- `--st-font-family` - Default font family
- `--st-font-size` - Default font size

#### Code Editor
- `--st-caret` - Caret color
- `--st-selection` - Selection color
- `--st-line-background` - Line background color
- `--st-line-highlight` - Line highlight color
- `--st-gutter-background` - Gutter background color
- `--st-gutter-foreground` - Gutter foreground color

#### Syntax Highlighting
- `--st-keyword` - Color for all keywords (control, operator, definition, module)
- `--st-name` - Color for identifiers (variables, properties, functions, classes, types)
- `--st-literal` - Color for constant values (strings, numbers, bools, null, regexp)
- `--st-mini-notation` - Color for mini-notation strings (double-quoted strings)
- `--st-operator` - Color for all operators (arithmetic, logic, bitwise, compare, etc.)
- `--st-punctuation` - Color for brackets, separators, arrows
- `--st-comment` - Color for comments (line and block)
- `--st-meta` - Color for meta/special (decorators, modifiers, invalid)

#### Extended UI
- `--st-accent` - Accent color
- `--st-success` - Success color
- `--st-warning` - Warning color
- `--st-error` - Error color
- `--st-border` - Border color
- `--st-hover` - Hover color
- `--st-scrollbar-thumb` - Scrollbar thumb color
- `--st-scrollbar-track` - Scrollbar track color


### Syntax Highlighting Classes

The actual syntax highlighting classes are defined in `packages/codemirror/themes.mjs`. These classes are applied to the CodeMirror editor DOM elements.

`base.css` assigns colors to these classes based on the well-known variables listed above, so you typically don't need to work with the classes directly unless you want more detailed control.


## JavaScript API

See `*.mjs` files in this directory for the JavaScript API.

Some notable functions:

- `getThemeVar(name, context?)` - Read a single CSS variable from the given DOM context (default `document.documentElement`). Useful when you need to read a theme's CSS variable from JavaScript.

- `getAnimationsEnabled()` - Check if CSS animations are enabled. Useful when you want to respect the 'Disable CSS Animations' setting from JavaScript.

- `isDarkTheme()` - Check if the current theme is light or dark. Useful when you want to respect the theme's light/dark mode from JavaScript.
