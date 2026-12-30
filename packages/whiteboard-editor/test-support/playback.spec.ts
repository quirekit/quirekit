import { expect, test } from "@playwright/test";

test("new strokes survive a file round trip and playback never edits the source", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  const box = (await canvas.boundingBox())!;
  for (const y of [180, 220]) {
    await page.mouse.move(box.x + 180, box.y + y);
    await page.mouse.down();
    await page.mouse.move(box.x + 380, box.y + y, { steps: 12 });
    await page.mouse.up();
  }
  const source = await page.evaluate(async () => {
    const board = window.whiteboardDemo!;
    const scene = await board.getScene();
    await board.importScene(JSON.stringify(scene));
    return board.getScene();
  });
  expect(source.elements).toHaveLength(2);
  for (const mark of source.elements) {
    const data = mark.customData as { quirekitTiming: { offsetsMs: number[] } };
    expect(data.quirekitTiming.offsetsMs).toHaveLength((mark.points as unknown[]).length);
    expect(data.quirekitTiming.offsetsMs[0]).toBe(0);
    expect(data.quirekitTiming.offsetsMs.at(-1)).toBeGreaterThan(0);
  }
  await page.getByRole("button", { name: "页面选项" }).click();
  await page.getByRole("menuitem", { name: "笔迹回放" }).click();
  const dialog = page.getByRole("dialog", { name: "笔迹回放" });
  await expect(dialog.getByRole("button", { name: "重播" })).toBeVisible();
  const slider = dialog.getByRole("slider");
  const pixels = () => dialog.locator("canvas").evaluate((el: HTMLCanvasElement) => {
    const rgba = el.getContext("2d")!.getImageData(0, 0, el.width, el.height);
    return rgba.data.reduce((n, v, i) => n + Number(i % 4 === 0 && v < 100), 0);
  });
  const full = await pixels();
  expect(full).toBeGreaterThan(100);
  await slider.press("Home");
  expect(await pixels()).toBeLessThan(full / 4);
  await dialog.getByRole("button", { name: "播放速度 1×" }).click();
  await expect(dialog.getByRole("button", { name: "播放速度 2×" })).toBeVisible();
  await slider.press("End");
  expect(await pixels()).toBe(full);
  await dialog.getByRole("button", { name: "重播" }).click();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(source);
});
