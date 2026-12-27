import { readFile } from 'node:fs/promises';
import { defineConfig } from 'tsup';

/** Drops comments and spare whitespace from the GLSL, which the JS minifier leaves alone. */
const glsl = {
  name: 'glsl',
  setup(build: { onLoad: (o: { filter: RegExp }, cb: (a: { path: string }) => Promise<{ contents: string; loader: 'ts' }>) => void }) {
    build.onLoad({ filter: /core[\\/]shader\.ts$/ }, async ({ path }) => ({
      loader: 'ts',
      contents: (await readFile(path, 'utf8')).replace(/`[^`]*`/g, s =>
        s.replace(/\/\/.*$/gm, '').replace(/\s*\n\s*/g, '\n').replace(/[ \t]*([{}()=,;+*/<>?:&|-])[ \t]*/g, '$1').replace(/([;{},])\n/g, '$1')),
    }));
  },
};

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
  esbuildPlugins: [glsl],
});
