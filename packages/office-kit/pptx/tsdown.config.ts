import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'tsdown';

// The library reports the upstream version it was taken from.
const upstream = JSON.parse(
  readFileSync(fileURLToPath(new URL('./UPSTREAM.json', import.meta.url)), 'utf8'),
) as { version: string };

export default defineConfig({
  entry: {
    index: 'src/index.ts',
    node: 'src/node.ts',
  },
  format: ['esm'],
  target: 'es2022',
  platform: 'neutral',
  deps: { neverBundle: [/^node:/] },
  dts: true,
  sourcemap: true,
  clean: true,
  treeshake: true,
  define: {
    __PPTX_KIT_VERSION__: JSON.stringify(upstream.version),
  },
});
