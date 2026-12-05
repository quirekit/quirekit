import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: ".", testMatch: "*.spec.ts",
  // Runs against the host applications, through recovery-hosts.config.ts.
  testIgnore: "host-recovery.spec.ts",
  workers: 1, reporter: "line", timeout: 60_000,
  outputDir: "../../../.playwright-results/mind-editor",
  use: { baseURL: "http://127.0.0.1:8993", browserName: "chromium", viewport: { width: 1440, height: 900 } },
  webServer: { command: "pnpm dev", url: "http://127.0.0.1:8993", timeout: 60_000, reuseExistingServer: false },
});
