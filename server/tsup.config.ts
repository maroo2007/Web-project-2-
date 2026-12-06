import { defineConfig } from 'tsup';

// Bundles the API into dist/index.js. The workspace package @musequest/shared is
// TypeScript source, so it is inlined; everything else stays in node_modules.
export default defineConfig({
  entry: ['src/index.ts'],
  outDir: 'dist',
  format: ['cjs'],
  platform: 'node',
  target: 'node20',
  sourcemap: true,
  clean: true,
  noExternal: ['@musequest/shared'],
});
