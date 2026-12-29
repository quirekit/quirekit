import { defineConfig } from "tsdown";

// Bundle only the shared icons and media adapter. A React editor does not load the Vue shell.
const boundaries = {
  alwaysBundle: [/^@quirekit\/classic-editor\/(icons|media)$/],
  neverBundle: [/^@quirekit\/classic-editor(?:\/shared)?$/, /^uuid$/, /^@quirekit\/ui\/shared$/, /^react(?:-dom)?(?:\/|$)/, /^@quirekit\/(?:media|core-react|ui-react|editor-ui-react|view)/]
};
export default defineConfig({
  // Reuse the React registry and locale data when compiling the product icon facade.
  outputOptions: { paths: { "@quirekit/ui/shared": "@quirekit/ui-react" } },
  entry: ["src/index.ts"], platform: "browser", format: "esm", dts: true, clean: true,
  banner: { js: '"use client";' },
  // Keep package type identities intact. Inlining the editor graph also copies
  // the PM view's global Node augmentation into a second declaration module.
  deps: { ...boundaries, dts: { neverBundle: [/^@quirekit\//, /^react(?:-dom)?(?:\/|$)/] } }
});
