import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Vue from "unplugin-vue/rolldown";
import { defineConfig } from "tsdown";

const pdfRoot = dirname(createRequire(import.meta.url).resolve("pdfjs-dist/package.json"));
const packageSourceRoot = fileURLToPath(new URL("./src", import.meta.url));

export default defineConfig({
  entry: { session: "src/session/index.ts", index: "src/index.ts", vue: "src/vue/index.ts" },
  format: "esm",
  platform: "browser",
  fixedExtension: true,
  dts: { vue: true },
  minify: true,
  sourcemap: false,
  clean: true,
  outDir: "dist",
  alias: { "@ai-chat": packageSourceRoot },
  plugins: [Vue({ isProduction: true }), {
    // Dependency prebuilding resolves `new URL()` assets, but not a script imported with `?url`.
    name: "quirekit-chat-pdf-worker",
    transform: {
      filter: { id: /\/src\/attachments\/pdf\.ts$/u },
      /** @param code - PDF attachment reader. @returns Source referring to the worker shipped with the package. */
      handler: code => code.replace('import("pdfjs-dist/build/pdf.worker.min.mjs?url")',
        'Promise.resolve({ default: new URL("./assets/pdf.worker.mjs", import.meta.url).href })')
    },
    /** Ships the PDF.js worker with its license. */
    generateBundle() {
      for (const [fileName, path] of [["pdf.worker.mjs", "build/pdf.worker.min.mjs"], ["pdf.worker.LICENSE.txt", "LICENSE"]] as const) {
        this.emitFile({ type: "asset", fileName: `assets/${fileName}`, source: readFileSync(join(pdfRoot, path)) });
      }
    }
  }],
  deps: {
    neverBundle: [/^vue$/, /^@vue\//],
    dts: { neverBundle: [/^vue$/, /^@vue\//] }
  }
});
