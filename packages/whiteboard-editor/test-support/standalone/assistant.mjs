import { expect, webkit } from "@playwright/test";

/** @param browser - Test engine. @param address - First-party build. @param name - Split assistant entry. */
async function interrupt(browser, address, name) {
  // Keep the offline shell from satisfying a simulated outage with a cached asset.
  const page = await browser.newPage({ serviceWorkers: "block" });
  try {
    let offline = true;
    let requests = 0;
    await page.route(`**/assets/${name}-*.js*`, route => {
      requests++;
      return offline ? route.abort() : route.continue();
    });
    await page.goto(address);
    const canvas = await page.locator(".qk-board-canvas").elementHandle();
    const chat = page.getByRole("complementary", { name: "AI 助手" });
    await page.getByRole("button", { name: "AI 助手", exact: true }).click();
    await expect(chat.getByRole("alert")).toContainText("检查网络");
    const attempts = requests;
    expect(attempts).toBeGreaterThan(0);
    offline = false;
    await chat.getByRole("button", { name: "重试" }).click();
    await expect(chat.getByText("连接 AI 模型", { exact: true })).toBeVisible();
    expect(requests).toBe(attempts + 1);
    expect(await canvas.evaluate(element => element.isConnected)).toBe(true);
  } finally {
    await page.close();
  }
}

/** @param chromium - Existing Chromium runner. @param address - Address of the production build. */
export async function checkAssistantRecovery(chromium, address) {
  const safari = await webkit.launch();
  try {
    for (const engine of [chromium, safari]) {
      for (const name of ["proposal", "conversation"]) await interrupt(engine, address, name);
    }
    console.log("Built assistant recovery passed in Chromium and WebKit.");
  } finally {
    await safari.close();
  }
}
