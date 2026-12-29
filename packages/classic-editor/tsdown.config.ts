import { fileURLToPath } from "node:url";
import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

const classicSourceRoot = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  entry: {
    index: "src/distribution/standalone.ts",
    icons: "src/icons/index.ts",
    media: "src/distribution/media.ts",
    shared: "src/distribution/shared.ts",
    presentation: "src/types/host/presentation.ts",
    headless: "src/distribution/headless.ts",
    vue: "src/distribution/vue.ts"
  },
  format: "esm",
  platform: "browser",
  fixedExtension: true,
  dts: { vue: true },
  minify: true,
  sourcemap: false,
  clean: true,
  css: { fileName: "components.css" },
  outDir: "dist",
  outputOptions: {
    codeSplitting: {
      groups: [{
        name: "classic-vendor",
        test: /node_modules[\\/](?!.*\.d\.(?:c|m)?ts$)/u
      }, {
        name: "classic-vendor.d",
        test: /node_modules[\\/].*\.d\.(?:c|m)?ts$/u
      }]
    }
  },
  alias: { "@classic": classicSourceRoot },
  plugins: [Vue({ isProduction: true })],
  deps: {
    dts: {
      neverBundle: ["@quirekit/classic-editor/presentation", /^vue$/, /^@vue\//]
    },
    neverBundle: [/^vue$/, /^@vue\//]
  }
});
