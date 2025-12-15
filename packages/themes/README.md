# @strudel/themes

CSS-based theming system for Strudel.

## Usage

```javascript
import { 
  setTheme, 
  getTheme,
  setDisableAnimations,
  getDisableAnimations,
  themes,
  getThemeVars,
  isDarkTheme
} from '@strudel/themes';

// Set the theme
setTheme('dracula');

// Get the currently active theme
const current = getTheme();

// Get list of available themes
console.log(Object.keys(themes)); // ['strudelTheme', 'dracula', ...]

// Read theme variables (useful for canvas/WebGL)
const vars = getThemeVars();
// { background: '#222', foreground: '#fff', caret: '#ffcc00', ... }

// Check if current theme is dark
if (isDarkTheme()) {
  // ...
}

// Respect accessibility settings: disable all animations
setDisableAnimations(true); // adds 'disable-animations' class to <html>
setDisableAnimations(false); // removes 'disable-animations' class from <html>

// Check if animations are disabled
if (getDisableAnimations()) {
  // ...
}
```

## API

### Theme Activation

- `setTheme(themeName)` - Switch to a theme
- `getTheme()` - Get currently active theme name
- `setDisableAnimations(value)` - Enable/disable CSS animations globally via the `disable-animations` class
- `getDisableAnimations()` - Check if CSS animations are disabled

### Theme Registry

- `themes` - Object mapping theme names to CSS strings (use `Object.keys(themes)` for list of names)
- `defaultTheme` - Default theme name
- `baseTheme` - Base CSS that all themes build upon

### Utilities

- `getThemeVar(name, context?)` - Read a single CSS variable from the given
    context (default `:root`)
- `getThemeVars(context?)` - Get all standard theme variables from the given
    context (default `:root`) as an object
- `isDarkTheme()` - Check if current theme is dark

## Creating Themes

Themes are CSS files that override CSS variables defined in `base.css`.

### Adding a New Theme

1. Create a `.css` file in the `css/` directory (e.g., `my-theme.css`)
2. Define CSS variables in `:root`:

```css
:root {
  /* Light/dark indicator ('light' or 'dark') */
  --lightDark: 'dark';

  /* Core UI Colors */
  --background: #282a36;
  --foreground: #f8f8f2;
  --caret: #f8f8f0;
  --selection: rgba(255, 255, 255, 0.1);
  --selectionMatch: rgba(255, 255, 255, 0.2);
  --lineHighlight: rgba(255, 255, 255, 0.1);
  --gutterBackground: transparent;
  --gutterForeground: #6272a4;

  /* Syntax Highlighting */
  --syntax-keyword: #ff79c6;
  --syntax-string: #f1fa8c;
  --syntax-number: #bd93f9;
  --syntax-comment: #6272a4;
  --syntax-function: #50fa7b;
  /* ... etc */
}
```

3. Run `pnpm generate:registry` to update `registry.mjs`

The registry is automatically regenerated during the build process.

### Theme Naming

Theme files are automatically converted from kebab-case to camelCase:
- `my-theme.css` → `myTheme`
- `dracula.css` → `dracula`
- `tokyo-night-storm.css` → `tokyoNightStorm`
