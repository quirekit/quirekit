import { defineConfig } from 'tsdown';

// Only the merge and animation-player entries are maintained here; the merge
// bundles the core's OPC/XML internals it reads, as upstream does.
export default defineConfig({
  entry: {
    merge: 'src/merge.ts',
    'internal/animation-player': 'src/internal-animation-player.ts',
  },
  format: ['esm'],
  target: 'es2022',
  platform: 'browser',
  deps: { neverBundle: [/^@quirekit\/office-kit-/] },
  dts: { oxc: true },
  sourcemap: true,
  clean: true,
});
