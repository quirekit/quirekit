import { expect, test } from "@playwright/test";

test("AI notes uses the same named wand in the toolbar and selection menu", async ({ page }) => {
  await page.goto("/");
  const name = "AI 整理成笔记";
  const action = page.getByRole("button", { name, exact: true });
  await action.hover();
  await expect(page.getByRole("tooltip")).toContainText(name);
  await expect(action.locator('[data-icon-name="wandSparkles"]')).toBeVisible();
  await page.locator(".qk-board-canvas").click({ button: "right", position: { x: 350, y: 140 } });
  await expect(page.getByRole("menuitem", { name }).locator('[data-icon-name="wandSparkles"]')).toBeVisible();
});

test("one interrupted download recovers on first open without requiring a second click", async ({ page }) => {
  let requests = 0;
  await page.route("**/assistant/proposal.ts*", route => ++requests === 1 ? route.abort() : route.continue());
  await page.goto("/");
  await page.getByRole("button", { name: "AI 助手", exact: true }).click();
  await expect(page.getByText("连接 AI 模型", { exact: true })).toBeVisible({ timeout: 15000 });
  expect(requests).toBe(2);
});

test("the assistant retries a failed import in place, without reloading the board", async ({ page }) => {
  let offline = true;
  let requests = 0;
  await page.route("**/assistant/proposal.ts*", route => {
    requests++;
    return offline ? route.abort() : route.continue();
  });
  await page.goto("/");
  const open = page.getByRole("button", { name: "AI 助手", exact: true });
  const panel = page.getByRole("complementary", { name: "AI 助手" });
  const original = await page.locator(".qk-board-canvas").elementHandle();
  await open.focus();
  await open.press("Enter");
  await expect(panel.getByRole("alert")).toContainText("检查网络");
  expect(requests).toBeLessThanOrEqual(3);
  const attempts = requests;
  offline = false;
  await panel.getByRole("button", { name: "重试" }).click();
  await expect(panel.getByText("连接 AI 模型", { exact: true })).toBeVisible({ timeout: 15000 });
  expect(requests).toBe(attempts + 1);
  expect(await original!.evaluate(el => el.isConnected)).toBe(true);
});

test("storage denial gives an actionable error and can be retried after access returns", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(() => {
    const storage = window.localStorage;
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        Object.defineProperty(window, "localStorage", { configurable: true, value: storage });
        throw new DOMException("Denied", "SecurityError");
      }
    });
  });
  await page.getByRole("button", { name: "AI 助手", exact: true }).click();
  const panel = page.getByRole("complementary", { name: "AI 助手" });
  await expect(panel.getByRole("alert")).toContainText("允许访问本机存储");
  await panel.getByRole("button", { name: "重试" }).click();
  await expect(panel.getByText("连接 AI 模型", { exact: true })).toBeVisible({ timeout: 15000 });
});
