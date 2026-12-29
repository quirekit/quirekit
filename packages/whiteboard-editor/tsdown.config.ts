import { readdirSync } from "node:fs";
import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

export default defineConfig({
  entry: {
    extensions: "src/extensions/index.ts",
    brushes: "src/extensions/brushes/preset.ts",
    collaboration: "src/extensions/collaboration/extension.ts",
    conversion: "src/extensions/conversion/extension.ts",
    workshop: "src/extensions/workshop/extension.ts",
    plugin: "src/plugin.ts", controls: "src/controls.ts", index: "src/index.ts", vue: "src/vue/index.ts"
  },
  format: "esm", fixedExtension: true, dts: { vue: true }, clean: true, outDir: "dist",
  // tsdown flattens the CSS imports, so font URLs remain relative to dist/style.css.
  copy: readdirSync(new URL("./src/board/fonts/", import.meta.url), { withFileTypes: true })
    .filter(entry => entry.isDirectory())
    .map(entry => ({ from: "src/board/fonts/" + entry.name + "/*.woff2", to: "dist/" + entry.name, flatten: true })),
  plugins: [Vue({ isProduction: true })],
  deps: { neverBundle: [/^vue$/, /^@vue\//, /^@quirekit\//], dts: { neverBundle: [/^vue$/, /^@vue\//, /^@quirekit\//] } },
});
