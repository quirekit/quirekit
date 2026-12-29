import { fileURLToPath } from "node:url";
import { defineConfig } from "tsdown";

// Bundle the relay into the Node entry. Keep the public site separate from server files and licenses.
export default defineConfig({
  cwd: fileURLToPath(new URL("../../../", import.meta.url)),
  entry: { server: "test-support/standalone/server/host.ts" },
  format: "cjs",
  platform: "node",
  target: "node22",
  fixedExtension: true,
  dts: false,
  clean: true,
  outDir: "dist-standalone",
  deps: { alwaysBundle: ["ws"], onlyBundle: ["ws"] },
  copy: [
    { from: "licenses/*.txt", to: "dist-standalone/licenses", flatten: true },
    { from: "node_modules/ws/LICENSE", to: "dist-standalone/licenses/ws", flatten: true }
  ]
});
