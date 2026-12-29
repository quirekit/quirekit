import { expect, test, type Page } from "@playwright/test";

/** @param page - Mounted workspace. @param points - Scene samples on an initially unzoomed page. */
async function trace(page: Page, points: number[][]): Promise<void> {
  const rect = (await page.locator(".qk-board-canvas").boundingBox())!;
  for (const [i, p] of points.entries()) {
    await page.mouse.move(rect.x + p[0]!, rect.y + p[1]!, { steps: i ? 4 : 1 });
    if (!i) await page.mouse.down();
  }
  await page.mouse.up();
}

test("constrain, duplicate, lasso, distribute, drill in and undo", async ({ page }) => {
  await page.goto("/");
  const tool = (name: string) => page.getByRole("radio", { name, exact: true }).click();
  const objects = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  await tool("矩形");
  await page.keyboard.down("Shift");
  await trace(page, [
    [300, 300],
    [420, 365]
  ]);
  await page.keyboard.up("Shift");
  expect((await objects())[0]).toMatchObject({ x: 300, y: 300, width: 120, height: 120 });
  await page.keyboard.down("Alt");
  await trace(page, [
    [350, 355],
    [540, 385]
  ]);
  await trace(page, [
    [540, 385],
    [830, 410]
  ]);
  await page.keyboard.up("Alt");
  expect((await objects()).map((item) => item.x)).toEqual([300, 490, 780]);
  await tool("套索");
  await trace(page, [
    [235, 250],
    [990, 250],
    [985, 545],
    [242, 530],
    [235, 250]
  ]);
  const arrange = page.getByRole("combobox", { name: "排列", exact: true });
  await arrange.click({ timeout: 3000 });
  await page.getByRole("option", { name: "水平等距" }).click();
  expect((await objects()).map((item) => item.x)).toEqual([300, 540, 780]);
  await page.locator(".qk-board").focus();
  await page.keyboard.press("ControlOrMeta+g");
  await page.mouse.dblclick(
    (await page.locator(".qk-board-canvas").boundingBox())!.x + 355,
    (await page.locator(".qk-board-canvas").boundingBox())!.y + 350
  );
  await page.keyboard.press("ArrowRight");
  expect((await objects()).map((item) => item.x)).toEqual([301, 540, 780]);
  await page.keyboard.press("ControlOrMeta+z");
  expect((await objects()).map((item) => item.x)).toEqual([300, 540, 780]);
});

test("choose a style before drawing, reuse it, then create and navigate a connected neighbor", async ({ page }) => {
  await page.goto("/");
  const tool = page.getByRole("radio", { name: "椭圆", exact: true });
  await tool.click();
  await page.getByRole("button", { name: "图形样式" }).click();
  await page.locator('[data-property="fillStyle"] label').nth(2).click();
  await page.keyboard.press("Escape");
  await trace(page, [
    [320, 325],
    [480, 440]
  ]);
  await tool.click();
  await trace(page, [
    [570, 320],
    [690, 420]
  ]);
  const objects = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect((await objects()).map((e) => e.fillStyle)).toEqual(["hachure", "hachure"]);
  await page.keyboard.press("ControlOrMeta+ArrowRight");
  expect((await objects()).map((e) => e.type)).toEqual(["ellipse", "ellipse", "ellipse", "arrow"]);
  await page.keyboard.press("Alt+ArrowLeft");
  await page.keyboard.press("ArrowDown");
  expect((await objects())[1]!.y).toBe(321);
});
