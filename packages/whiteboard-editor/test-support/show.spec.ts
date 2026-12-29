import { test, expect } from "@playwright/test";

test("present region slides in reading order and exit without touching edit state", async ({ page }) => {
  await page.goto("/");
  await page.locator(".qk-board-canvas").waitFor();
  const saved = await page.evaluate(async () => {
    const board = window.whiteboardDemo!;
    const scene = await board.getScene();
    const elements = ["#228833", "#bb2255"].map((backgroundColor, i) => ({
      id: "box" + i,
      type: "rectangle",
      x: 300 - i * 300,
      y: 0,
      width: 180,
      height: 240,
      strokeWidth: 1,
      backgroundColor,
      strokeColor: backgroundColor,
      fillStyle: "solid",
      customData: { quirekitExportRegion: true }
    }));
    await board.importScene(JSON.stringify({ ...scene, elements }));
    board.zoom(1.5);
    return [await board.getScene(), board.getViewport?.()];
  });
  await page.getByRole("button", { name: "页面选项" }).click();
  await page.getByRole("menuitem", { name: "开始演示" }).click();
  const deck = page.getByRole("dialog", { name: "演示" });
  const color = () =>
    deck
      .locator("canvas")
      .first()
      .evaluate((el: HTMLCanvasElement) => [...el.getContext("2d")!.getImageData(el.width / 2, el.height / 2, 1, 1).data]);
  await expect(deck).toContainText("1 / 2");
  await expect.poll(color).toEqual([187, 34, 85, 255]);
  await page.keyboard.press("ArrowRight");
  await expect.poll(color).toEqual([34, 136, 51, 255]);
  await deck.getByRole("button", { name: "上一张" }).click();
  await expect(deck).toContainText("1 / 2");
  await page.keyboard.press("Escape");
  await expect(deck).toHaveCount(0);
  expect(
    await page.evaluate(async () => [await window.whiteboardDemo!.getScene(), window.whiteboardDemo!.getViewport?.()])
  ).toEqual(saved);
});
