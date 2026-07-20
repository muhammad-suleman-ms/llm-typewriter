import { defineConfig } from 'tsup';

/**
 * tsup build configuration.
 *
 * Produces both ESM (`.js`) and CommonJS (`.cjs`) bundles plus `.d.ts`
 * type definitions. `treeshake` + `splitting` keep the published bundle
 * lean and tree-shakable so consumers only pay for the hooks they import.
 */
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: true,
  sourcemap: true,
  clean: true,
  minify: true,
  treeshake: true,
  splitting: false,
  target: 'es2020',
  outExtension({ format }) {
    return { js: format === 'cjs' ? '.cjs' : '.js' };
  },
  // React is a peer dependency — never bundle it.
  external: ['react', 'react-dom', 'zod'],
});
