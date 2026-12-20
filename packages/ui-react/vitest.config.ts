import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "@quirekit/ui/shared": fileURLToPath(new URL("../ui/src/shared/index.ts", import.meta.url)) }
  },
  test: { include: ["tests/*.test.tsx"] }
});
