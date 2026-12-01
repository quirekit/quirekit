import { defineConfig } from "tsdown";

export default defineConfig({
  // The Worker script and the module that starts it sit side by side at the root of dist, so the starter's
  // `new URL("./stream-worker.mjs", import.meta.url)` finds the script after bundling.
  entry: { index: "src/index.ts", "worker-client": "src/runtime/worker/create.ts", "stream-worker": "src/runtime/worker/entry.ts" },
  format: "esm",
  platform: "neutral",
  fixedExtension: true,
  dts: true,
  minify: true,
  sourcemap: false,
  clean: true,
  outDir: "dist"
});
