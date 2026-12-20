import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * @param path - Path relative to this package.
 * @returns Absolute path.
 */
function source(path: string): string {
  return fileURLToPath(new URL(path, import.meta.url));
}

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@quirekit\/storage-(webdav|s3)$/u, replacement: source("../$1/src/index.ts") },
      { find: /^@quirekit\/storage\/(http|testing)$/u, replacement: source("../core/src/$1/index.ts") },
      { find: /^@quirekit\/storage$/u, replacement: source("../core/src/index.ts") }
    ]
  },
  test: { include: ["src/**/*.test.ts"] }
});
