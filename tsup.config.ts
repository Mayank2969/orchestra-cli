import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  dts: true,
  clean: true,
  shims: true,
  outDir: 'dist',
  sourcemap: true,
  minify: false,
  splitting: false,
  treeshake: true,
  esbuildOptions(options) {
    options.charset = 'utf8';
  },
});
