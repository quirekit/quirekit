import { standalone } from "./standalone/server/offline";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import vue from "@vitejs/plugin-vue";
import UnoCSS from "@unocss/vite";
import { defineConfig } from "vite";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const paths = JSON.parse(readFileSync(`${root}tsconfig.base.json`, "utf8")).compilerOptions.paths as Record<string, string[]>;
// A LAN preview needs a certificate trusted by the viewing device for the clipboard, encryption and offline storage.
const { QK_BOARD_TLS_CERT: cert, QK_BOARD_TLS_KEY: key } = process.env;
if (!!cert !== !!key) throw new Error("Set both QK_BOARD_TLS_CERT and QK_BOARD_TLS_KEY.");
const tls = cert && key ? { https: { cert: readFileSync(cert), key: readFileSync(key) } } : {};
export default defineConfig({
  root: fileURLToPath(new URL("./", import.meta.url)),
  publicDir: "standalone/public",
  build: {outDir:"../dist-standalone/site", emptyOutDir: true},
  plugins: [standalone(),vue(), UnoCSS({ configFile: fileURLToPath(new URL("./uno.config.ts", import.meta.url)) })],
  resolve: { alias: Object.entries({
    ...paths,
    // Development must stay available during a concurrent clean rebuild of the chat package.
    "@quirekit/ai-chat/styles.css": ["packages/ai/chat/src/styles.css"]
  } as Record<string, string[]>).filter(([name,entries]) => !name.includes("*") && !entries[0]?.includes(".d.")).map(([name, entries]) => ({
    find: new RegExp(`^${name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), replacement: `${root}${entries[0]!}`,
  })) },
  preview: { ...tls },
  server: { ...tls, host: "127.0.0.1", port: 8997, strictPort: true, fs: { allow: [root] } },
});
