import { fileURLToPath } from "node:url";
import Vue from "unplugin-vue/vite";
import { defineConfig } from "vitest/config";

/**
 * @param path - Path relative to this package.
 * @returns Absolute path.
 */
function source(path: string): string {
  return fileURLToPath(new URL(path, import.meta.url));
}

export default defineConfig({
  plugins: [Vue()],
  resolve: {
    alias: [
      { find: /^@quirekit\/storage\/(http|testing|workspace)$/u, replacement: source("../core/src/$1/index.ts") },
      { find: /^@quirekit\/storage$/u, replacement: source("../core/src/index.ts") }
    ]
  },
  test: { include: ["src/**/*.test.ts"] }
});
