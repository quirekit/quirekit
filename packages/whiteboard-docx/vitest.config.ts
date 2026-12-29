import { defineConfig } from "vitest/config";
export default defineConfig({ resolve: { alias: {
  "@quirekit/whiteboard": new URL("../whiteboard/src/index.ts", import.meta.url).pathname,
  "@quirekit/media": new URL("../media/src/index.ts", import.meta.url).pathname,
  "@quirekit/lit-docx-contract": new URL("../lit-docx-contract/src/index.ts", import.meta.url).pathname,
  "@quirekit/lit-docx/features": new URL("../lit-docx/src/features.ts", import.meta.url).pathname,
  "@quirekit/lit-docx": new URL("../lit-docx/src/index.ts", import.meta.url).pathname,
} }, test: { include: ["src/**/*.test.ts"] } });
