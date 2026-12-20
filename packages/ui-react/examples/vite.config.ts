import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

export default defineConfig({
  // Compile Ark subpaths together so dynamically added fixtures share presence contexts.
  optimizeDeps: { include: ["@ark-ui/react/*"] },
  resolve: {
    alias: [
      { find: /^@quirekit\/ui-react$/, replacement: fileURLToPath(new URL("../src/index.ts", import.meta.url)) },
      { find: "@quirekit/ui-react/styles.css", replacement: fileURLToPath(new URL("../../unocss-preset/dist/quirekit.css", import.meta.url)) },
      { find: "@quirekit/ui/shared", replacement: fileURLToPath(new URL("../../ui/src/shared/index.ts", import.meta.url)) }
    ],
    dedupe: ["vue", "react", "react-dom"]
  },
  define: { __VUE_OPTIONS_API__: true, __VUE_PROD_DEVTOOLS__: false, __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: false }
});
