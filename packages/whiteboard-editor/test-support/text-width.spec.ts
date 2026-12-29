import { test, expect, type Page } from "@playwright/test";

/** @param page - Active workspace. @param side - Editable side. @param dx - Horizontal screen displacement. */
async function dragSide(page: Page, side: string, dx: number): Promise<void> {
  const handle = page.locator('.qk-board-text-frame [data-side="' + side + '"]');
  await expect(handle).toBeVisible({ timeout: 1800 });
  const box = (await handle.boundingBox())!;
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 + dx, box.y + box.height / 2, { steps: 4 });
  await page.mouse.up();
}

test("editing edges pin the opposite edge and reset reflows only soft wraps while retaining native focus", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "文字", exact: true }).click();
  await page.mouse.click(420, 320);
  const field = page.getByRole("textbox", { name: "编辑文字" });
  const frame = page.locator(".qk-board-text-frame");
  const value = "编辑文字时保留原文换行\n第二行";
  await field.fill(value);
  await expect(frame).toBeVisible({ timeout: 1800 });
  await expect(frame.locator("svg:visible")).toHaveCount(0);
  for (const side of ["w", "e"]) {
    const edge = frame.locator('[data-side="' + side + '"]');
    expect(await edge.evaluate(el => getComputedStyle(el, "::after").content)).toBe("none");
    expect(await edge.evaluate(el => getComputedStyle(el).cursor)).toBe("ew-resize");
  }
  const start = (await frame.boundingBox())!;
  await dragSide(page, "e", -85);
  await expect(field).toBeFocused();
  const fixed = (await frame.boundingBox())!;
  expect(fixed.width).toBeCloseTo(start.width - 85, 0);
  expect(fixed.height).toBeGreaterThan(start.height);
  await page.getByRole("button", { name: "恢复自动宽度" }).click();
  await expect(field).toBeFocused();
  expect(await field.inputValue()).toBe(value);
  expect((await frame.boundingBox())!.width).toBeCloseTo(start.width, 0);
  await dragSide(page, "w", 65);
  const left = (await frame.boundingBox())!;
  expect(left.x + left.width).toBeCloseTo(start.x + start.width, 0);
  await expect(field).toBeFocused();
  await page.keyboard.press("Escape");
  const first = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[0]);
  expect(await first()).toMatchObject({ autoResize: false, originalText: value });
  await page.mouse.click(left.x + 20, left.y + 10);
  await page
    .locator('.qk-board-style [aria-label="恢复自动宽度"]')
    .or(page.getByRole("button", { name: "恢复自动宽度" }))
    .first()
    .click();
  expect(await first()).toMatchObject({ autoResize: true, text: value });
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect(await first()).toMatchObject({ autoResize: false });
  await page.mouse.dblclick(left.x + 20, left.y + 10);
  await dragSide(page, "e", 90);
  await expect(field).toBeFocused();
  await page.keyboard.press("Escape");
  expect((await first())!.width).toBeCloseTo(left.width + 90, 0);
});

test.describe("small touch screens", () => {
  test.use({ hasTouch: true, viewport: { width: 320, height: 568 } });
  test("single tap restores width and follows the active end as text gets wider than the screen", async ({ page }) => {
    await page.goto("/");
    await page.locator(".qk-board-canvas").click({ position: { x: 140, y: 135 } });
    await page.keyboard.press("t");
    await page.mouse.click(51, 220);
    const input = page.getByRole("textbox", { name: "编辑文字" });
    const frame = page.locator(".qk-board-text-frame");
    await input.fill("设计稿评审会安排");
    await dragSide(page, "e", -80);
    await dragSide(page, "w", 23);
    const bounds = (await frame.boundingBox())!;
    const hit = await page.evaluate(({x, y, width}) =>
      document.elementFromPoint(x + width / 2, y - 4)?.getAttribute("data-side"), bounds);
    expect(hit).toBe("n");
    const action = (await page.getByRole("button", { name: "恢复自动宽度" }).boundingBox())!;
    expect(action.x + action.width / 2).toBeCloseTo(bounds.x + bounds.width / 2, 0);
    expect(action.y + action.height).toBeLessThanOrEqual(bounds.y - 24);
    await page.keyboard.insertText("周五下午三点（请按时参加）");
    const reset = page.getByRole("button", { name: "恢复自动宽度" });
    await reset.tap();
    await expect(reset).toBeHidden({ timeout: 1200 });
    await expect(input).toBeFocused();
    await page.keyboard.insertText("。");
    await expect(input).toHaveValue("设计稿评审会安排周五下午三点（请按时参加）。");
    const box = (await frame.boundingBox())!;
    expect(box.width).toBeGreaterThan(320);
    expect(box.x + box.width).toBeLessThan(315);
    for (let i = 0; i < 22; i++) await page.keyboard.press("ArrowLeft");
    await expect.poll(async () => (await frame.boundingBox())!.x).toBeGreaterThan(0);
  });
});
