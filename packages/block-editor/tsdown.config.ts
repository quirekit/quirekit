import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { controls: "src/controls.ts", index: "src/index.ts", vue: "src/vue/index.ts", ai: "src/ai/index.ts", "ai-model": "src/ai/model/index.ts" },
  format: "esm", fixedExtension: true, dts: { vue: true }, clean: true, outDir: "dist",
  plugins: [Vue({ isProduction: true })],
  deps: { neverBundle: [/^vue$/, /^@vue\//], dts: { neverBundle: [/^vue$/, /^@vue\//] } }
});
