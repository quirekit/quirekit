import { defineConfig } from "tsdown";

const boundaries = { neverBundle: [/^react(?:-dom)?(?:\/|$)/, /^@quirekit\/(?:ui-react|editor-ui-react|ai-runtime|ai-chat|ai-assistant)/] };
export default defineConfig({
  entry: ["src/index.ts"], platform: "browser", format: "esm", dts: true, clean: true,
  banner: { js: '"use client";' }, deps: { ...boundaries, dts: boundaries }
});
