import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts", "src/brushes.ts", "src/workshop.ts", "src/collaboration.ts", "src/conversion.ts"],
  format: "esm", fixedExtension: true, dts: true, clean: true,
  deps: { neverBundle: [/^@quirekit\//], dts: { neverBundle: [/^@quirekit\//] } }
});
