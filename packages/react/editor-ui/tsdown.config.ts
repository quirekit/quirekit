import { defineConfig } from "tsdown";

// Only the framework-neutral projections travel with the React distribution.
const boundaries = { alwaysBundle: [/^@quirekit\/editor-ui\//, /^@quirekit\/ui\/shared$/], neverBundle: [/^react(?:-dom)?(?:\/|$)/, /^@quirekit\/(?:ui-react|license|core|seal|drawing-geometry|extension-authoring)/] };
export default defineConfig({
  entry: ["src/index.ts"], platform: "browser", format: "esm", dts: true, clean: true,
  banner: { js: '"use client";' }, deps: { ...boundaries, dts: boundaries }
});
