import { defineConfig } from 'vite';
import { resolve } from 'path';

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [],
  build: {
    lib: {
      entry: resolve(__dirname, 'index.mjs'),
      formats: ['es'],
      fileName: (ext) => ({ es: 'index.mjs' })[ext],
    },
    rollupOptions: {
      // No external dependencies - CSS is inlined via ?raw imports
      external: [],
    },
    target: 'esnext',
  },
  // Ensure CSS files can be imported as raw strings
  assetsInclude: ['**/*.css'],
});
