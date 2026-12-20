import { defineConfig } from 'tsup';

export default defineConfig({
  entry: { index: 'src/index.ts', react: 'src/react.tsx', element: 'src/element.ts' },
  format: ['esm'],
  dts: true,
  clean: true,
  minify: true,
  treeshake: true,
  splitting: true,
  sourcemap: false,
  target: 'es2020',
  external: ['react', 'react/jsx-runtime'],
});
