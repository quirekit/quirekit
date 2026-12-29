import { defineConfig } from "tsdown";

export default defineConfig({
  entry: ["src/index.ts"], platform: "browser", format: "esm", dts: true, clean: true,
  banner: { js: '"use client";' }
});
