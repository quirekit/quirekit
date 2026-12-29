import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { relay } from "./relay";

/** @returns Same-origin collaboration and a production-only, versioned app shell. */
export function standalone(): Plugin {
  return {
    name: "whiteboard-standalone",
    configureServer(server) {
      // The preview root is test-support. Vue also needs invalidation events for type-only props outside that root.
      const packages = new URL("../../../../", import.meta.url);
      server.watcher.add(
        readdirSync(packages).filter(name => name.startsWith("whiteboard-")).map((name) =>
          fileURLToPath(new URL(name + "/src", packages))
        )
      );
      if (server.httpServer) relay(server.httpServer);
    },
    configurePreviewServer(server) {
      relay(server.httpServer);
    },
    generateBundle: {
      order: "post",
      handler(_, bundle) {
        this.emitFile({
          type: "asset",
          fileName: "whiteboard-fonts.LICENSE.txt",
          source: readFileSync(new URL("../../../licenses/whiteboard-fonts.LICENSE.txt", import.meta.url), "utf8")
        });
        const files = Object.keys(bundle).filter((name) => !name.endsWith(".map"));
        const source = readFileSync(new URL("./worker.js", import.meta.url), "utf8");
        const hash = createHash("sha256").update(source);
        for (const file of files) {
          const item = bundle[file]!;
          hash.update(file).update(item.type === "chunk" ? item.code : item.source);
        }
        for (const name of ["board-icon.svg", "board.webmanifest", "board-192.png", "board-512.png"]) {
          hash.update(readFileSync(new URL("../public/" + name, import.meta.url)));
          files.push(name);
        }
        const cache = "qk-board-" + hash.digest("hex").slice(0, 20);
        this.emitFile({
          type: "asset",
          fileName: "board-worker.js",
          source: "const VERSION=" + JSON.stringify(cache) + ",FILES=" + JSON.stringify(files) + ";\n" + source
        });
      }
    }
  };
}
