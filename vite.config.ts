import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// The website: homepage + playground, both built on the real source in src/.
export default defineConfig({
  root: 'web',
  base: './',
  build: {
    outDir: '../site',
    emptyOutDir: true,
    rollupOptions: { input: { home: resolve(__dirname, 'web/index.html'), playground: resolve(__dirname, 'web/playground.html') } },
  },
});
