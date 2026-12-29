import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

// The form adapter loads the devtools API lazily. Its kit and shared modules are
// internal dependencies, so a Vue host only has to provide Vue and Ark.
const vuePeers = [/^vue$/, /^@vue\/(?!devtools-)/, /^@ark-ui\/vue/];

export default defineConfig({
  entry: {
    index: "src/index.ts",
    shared: "src/shared/index.ts",
    "html-sandbox": "src/vue/html-sandbox/index.ts",
    vue: "src/vue/index.ts",
    chat: "src/vue/chat/index.ts"
  },
  format: "esm",
  platform: "browser",
  fixedExtension: true,
  dts: { vue: true },
  clean: true,
  outDir: "dist",
  plugins: [Vue({ isProduction: true })],
  deps: {
    dts: { neverBundle: vuePeers },
    neverBundle: vuePeers
  }
});
