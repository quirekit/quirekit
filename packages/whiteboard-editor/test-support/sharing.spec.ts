import { test, expect, type Page } from "@playwright/test";

/** @param page - Standalone board. @param leave - Disconnect. */
async function share(page: Page, leave = false): Promise<void> {
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  await page.getByRole("option", { name: leave ? "退出协作" : "在本机标签页间协作" }).click();
  await expect(page.locator(".qk-board[data-sharing]")).toHaveCount(leave ? 0 : 1);
}

/** @param page - Current instance. @param x - Start coordinate. */
async function draw(page: Page, x: number): Promise<void> {
  await page.getByRole("radio", { name: "矩形", exact: true }).click();
  await page.mouse.move(x, 320);
  await page.mouse.down();
  await page.mouse.move(x + 130, 400, { steps: 3 });
  await page.mouse.up();
}

/** @param page - Current instance. @returns Visible identities in layer order. */
async function ids(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.map((item) => item.id));
}

test("two independent tabs converge, undo only their own change and disconnect", async ({ page, context }) => {
  const peer = await context.newPage();
  try {
    await Promise.all([peer.goto("/"), page.goto("/")]);
    await share(page);
    await share(peer);
    await Promise.all([draw(page, 360), draw(peer, 790)]);
    await expect.poll(() => ids(page)).toHaveLength(2);
    await expect.poll(() => ids(peer)).toEqual(await ids(page));
    await page.getByRole("button", { name: "撤销", exact: true }).click();
    await expect.poll(() => ids(peer)).toHaveLength(1);
    expect(await ids(page)).toEqual(await ids(peer));
    await page.getByRole("button", { name: "重做", exact: true }).click();
    await expect.poll(() => ids(peer)).toHaveLength(2);
    await share(peer, true);
    await draw(page, 500);
    expect(await ids(page)).toHaveLength(3);
    expect(await ids(peer)).toHaveLength(2);
  } finally {
    await peer.close();
  }
});
