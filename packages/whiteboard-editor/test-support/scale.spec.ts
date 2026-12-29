import { expect, test } from "@playwright/test";

test("5000-object camera traces keep layer and pointer semantics with bounded repeated work", async ({ page }) => {
  await page.goto("/");
  await page.locator(".qk-board-canvas").waitFor();
  const metrics = await page.evaluate(async () => {
    return (await import("./scale")).measure();
  });
  console.log("90 frames", metrics);
  expect(metrics.identical).toBe(true);
  expect(metrics.max).toBeLessThan(60);
});
