import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { index: "src/index.ts", vue: "src/vue/index.ts", ai: "src/ai/index.ts" },
  format: "esm", fixedExtension: true, dts: { vue: true }, clean: true, outDir: "dist",
  plugins: [Vue({ isProduction: true })],
  deps: { neverBundle: [/^vue$/, /^@vue\//], dts: { neverBundle: [/^vue$/, /^@vue\//] } }
});
