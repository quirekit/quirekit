import { copyFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

// Both frameworks use the same class contracts for gestures, previews and rails.
await copyFile(fileURLToPath(import.meta.resolve("@quirekit/editor-ui/styles.css")), "dist/styles.css");
