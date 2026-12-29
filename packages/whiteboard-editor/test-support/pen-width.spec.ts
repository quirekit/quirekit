import { expect, test } from "@playwright/test";
import { exportWhiteboard } from "./helpers";

test("a pen can get thinner between strokes without changing earlier ink", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  const width = page.getByRole("combobox", { name: "线宽", exact: true });
  const thinner = page.getByRole("button", { name: "减细线条" });
  const canvas = page.locator(".qk-board-canvas");
  const box = (await canvas.boundingBox())!;
  /** @param y - Row of the next separate stroke in the canvas. */
  async function write(y: number) {
    await page.mouse.move(box.x + 320, box.y + y);
    await page.mouse.down();
    await page.mouse.move(box.x + 460, box.y + y, { steps: 8 });
    await page.mouse.up();
  }

  await expect(width).toHaveValue("3");
  await write(240);
  await thinner.click();
  await expect(width).toHaveValue("2");
  await write(280);
  await width.click();
  await page.getByRole("option", { name: "1", exact: true }).click();
  await expect(width).toHaveValue("1");
  await expect(thinner).toBeDisabled();
  await write(320);
  await page.getByRole("button", { name: "加粗线条" }).click();
  await expect(width).toHaveValue("2");
  await write(360);
  await width.fill("1");
  await width.press("Enter");
  await expect(width).toHaveValue("1");
  await write(400);

  const saved = await exportWhiteboard(page);
  expect(saved.elements).toMatchObject([3, 2, 1, 2, 1].map(strokeWidth => ({ type: "freedraw", strokeWidth })));
  await page.evaluate(data => window.whiteboardDemo!.importScene(data), JSON.stringify(saved));
  expect((await exportWhiteboard(page)).elements).toEqual(saved.elements);
});
