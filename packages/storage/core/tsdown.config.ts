import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    workspace: "src/workspace/index.ts",
    http: "src/http/index.ts",
    testing: "src/testing/index.ts"
  },
  format: "esm",
  dts: true,
  clean: true
});
