import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

export default defineConfig({
  entry: { index: "src/index.ts", vue: "src/vue/index.ts", localization: "src/vue/localization/index.ts", table: "src/vue/table/index.ts", formatting: "src/vue/formatting/index.ts", search: "src/vue/search/index.ts", "block-rail": "src/vue/block-rail/index.ts", "block-rail-placement": "src/block-rail/index.ts", shapes: "src/vue/shapes/index.ts", ruler: "src/ruler/index.ts",
    controls: "src/controls/index.ts", activity: "src/activity/index.ts", workspace: "src/workspace/index.ts", "vue-workspace": "src/vue/workspace/index.ts",
    "text-formatting": "src/formatting/index.ts", "paint-settings": "src/paint-settings/index.ts", "vue-paint-settings": "src/vue/paint-settings/index.ts", object: "src/vue/object/index.ts", "floating-panel": "src/vue/floating-panel/index.ts",
    "context-card": "src/vue/context-card/index.ts", overlay: "src/vue/overlay/index.ts", seal: "src/vue/seal/index.ts" },
  format: "esm", fixedExtension: true, dts: { vue: true }, clean: true, outDir: "dist",
  css: { fileName: "vue.css" },
  plugins: [Vue({ isProduction: true })],
  deps: { neverBundle: [/^vue$/, /^@vue\//], dts: { neverBundle: [/^vue$/, /^@vue\//] } }
});
