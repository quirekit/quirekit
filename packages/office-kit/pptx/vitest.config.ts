import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

// Upstream tests also render through the sibling preview source; both names
// resolve to TypeScript sources so no build is needed to run them.
export default defineConfig({
  resolve: {
    alias: {
      '@quirekit/office-kit-pptx': fileURLToPath(new URL('./src/api/index.ts', import.meta.url)),
      '@quirekit/office-kit-pptx-preview': fileURLToPath(new URL('../preview/src/index.ts', import.meta.url)),
    },
  },
  test: {
    include: ['src/**/*.test.ts', 'test/**/*.test.ts'],
    environment: 'node',
  },
});
