import { defineConfig } from "@playwright/test";

const consumer = process.env.QK_UI_CONSUMER_URL;
const baseURL = consumer ?? "http://127.0.0.1:5216";

export default defineConfig({
  testDir: "tests",
  testMatch: "**/*.spec.ts",
  use: { baseURL, viewport: { width: 948, height: 780 }, contextOptions: { reducedMotion: "reduce" }, trace: "retain-on-failure" },
  outputDir: "../../.tmp/ui-react/playwright",
  ...(consumer ? { grep: /#react|React StrictMode/ } : {
    webServer: { command: "pnpm dev", url: baseURL, reuseExistingServer: process.env.QK_UI_REUSE_SERVER === "1" }
  })
});
