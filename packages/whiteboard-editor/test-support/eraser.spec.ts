import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import type { Item } from "../src/board/model/types";
import { exportWhiteboard, selectWhiteboardSetting } from "./helpers";

test.use({ hasTouch: true, deviceScaleFactor: 2 });

/** @param page - Workspace with ink. @returns The current paper, without controls. */
function preview(page: Page) {
  return page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).preview.dataUrl);
}

/** @param page - Ready workspace. @param label - Choice label. @param value - Target option. */
async function choose(page: Page, label: string, value: string): Promise<void> {
  await page.getByRole("combobox", { name: label, exact: true }).tap();
  await page.getByRole("option", { name: value, exact: true }).tap();
}

/** @param page - Editor. @param points - CSS pixel coordinates in the canvas. @returns Live alpha channel. */
function alpha(page: Page, points: number[][]) {
  return page.locator(".qk-board-canvas").evaluate((canvas: HTMLCanvasElement, samples) => {
    const ctx = canvas.getContext("2d")!;
    const scale = canvas.width / canvas.clientWidth;
    return samples.map(point => ctx.getImageData(point[0]! * scale, point[1]! * scale, 1, 1).data[3]);
  }, points);
}

/** @param page - Workspace. @param src - Rendered PNG or SVG data URL. */
async function checkHole(page: Page, src: string): Promise<void> {
  const red = await page.evaluate(async data => {
    const image = new Image();
    image.src = data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    return [0.25, 0.5, 0.75].map(fraction => ctx.getImageData(canvas.width * fraction, canvas.height / 2, 1, 1).data[0]);
  }, src);
  expect(red[1]).toBe(255);
  expect(red[0]).toBeLessThan(100);
  expect(red[2]).toBeLessThan(100);
}

test("pixel eraser previews without committing, preserves pinholes in PNG, SVG and files, and remembers size", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  await choose(page, "线宽", "20");
  const { x, y } = (await page.locator(".qk-board-canvas").boundingBox())!;
  await page.mouse.move(x + 230, y + 300);
  await page.mouse.down();
  await page.mouse.move(x + 590, y + 300);
  await page.mouse.up();
  const samples = [
    [410, 300],
    [410, 291],
    [405, 300]
  ];
  await expect.poll(() => alpha(page, samples)).toEqual([255, 255, 255]);
  await page.getByRole("radio", { name: "橡皮擦", exact: true }).tap();
  await choose(page, "擦除方式", "像素橡皮擦");
  const size = page.getByRole("combobox", { name: "橡皮大小" });
  await expect(size).toHaveValue("14");
  await page.mouse.move(x + 410, y + 300);
  await page.mouse.down();
  await expect.poll(() => alpha(page, samples)).toEqual([0, 255, 0]);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => alpha(page, samples)).toEqual([255, 255, 255]);
  await page.getByRole("radio", { name: "橡皮擦", exact: true }).tap();
  await page.mouse.click(x + 410, y + 300);
  await expect.poll(() => alpha(page, samples)).toEqual([0, 255, 0]);
  const png = await preview(page);
  await checkHole(page, png);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  await page.getByRole("combobox", { name: "命令菜单" }).fill("导出整页 SVG");
  await page.getByRole("option", { name: "导出整页 SVG", exact: true }).click();
  const svg = await readFile(await (await pending).path());
  await checkHole(page, "data:image/svg+xml;base64," + svg.toString("base64"));
  await page.getByRole("button", { name: "增大橡皮" }).tap();
  await expect(size).toHaveValue("15");
  const saved = await exportWhiteboard(page);
  expect(saved.elements).toHaveLength(1);
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeTruthy();
  await page.reload();
  await page.getByRole("radio", { name: "橡皮擦", exact: true }).tap();
  await expect(size).toHaveValue("15");
  expect(await preview(page)).toEqual(png);
  expect((await exportWhiteboard(page)).elements).toEqual(saved.elements);
});

test("a single sweep separates all fourteen brush families and undo restores the original ink", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  const { x, y } = (await page.locator(".qk-board-canvas").boundingBox())!;
  const names = [
    "签字笔",
    "软笔",
    "马克笔",
    "荧光笔",
    "铅笔",
    "书法笔",
    "水彩笔",
    "钢笔",
    "毛笔",
    "粉笔",
    "蜡笔",
    "干刷",
    "排刷",
    "喷枪"
  ];
  for (const [i, name] of names.entries()) {
    await page.locator(".qk-board-brush [role=combobox]").tap();
    await page.getByRole("option", { name, exact: true }).tap();
    await page.mouse.move(x + 200, y + 120 + i * 42);
    await page.mouse.down();
    await page.mouse.move(x + 700, y + 120 + i * 42, { steps: 12 });
    await page.mouse.up();
  }
  const original = await preview(page);
  await page.getByRole("radio", { name: "橡皮擦", exact: true }).tap();
  await choose(page, "擦除方式", "像素橡皮擦");
  await page.mouse.move(x + 450, y + 85);
  await page.mouse.down();
  await page.mouse.move(x + 450, y + 704);
  await page.mouse.up();
  const source = await exportWhiteboard(page);
  expect(source.elements).toHaveLength(28);
  await expect
    .poll(() =>
      alpha(
        page,
        names.map((_, i) => [450, 120 + 42 * i])
      )
    )
    .toEqual(names.map(() => 0));
  const erased = await preview(page);
  expect(erased).not.toEqual(original);
  await page.getByRole("button", { name: "撤销", exact: true }).tap();
  expect(await preview(page)).toEqual(original);
  await page.getByRole("button", { name: "重做", exact: true }).tap();
  expect(await preview(page)).toEqual(erased);
  await page.getByRole("button", { name: "撤销", exact: true }).tap();
  await page.evaluate(data => window.whiteboardDemo!.importScene(data), JSON.stringify(source));
  expect(await preview(page)).toEqual(erased);
  expect((await exportWhiteboard(page)).elements).toEqual(source.elements);
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeTruthy();
  await page.reload();
  await page.locator(".qk-board-canvas").waitFor();
  expect(await preview(page)).toEqual(erased);
});

for (const width of [320, 390])
  test("eraser controls fit touch width " + width, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto("/");
    if (width === 320) {
      await selectWhiteboardSetting(page, "English");
      await selectWhiteboardSetting(page, "Dark");
    }
    const t = (zh: string, en: string) => (width === 320 ? en : zh);
    await page.getByRole("button", { name: t("全部绘图工具", "All drawing tools") }).tap();
    await page
      .locator(".qk-board-palette")
      .getByRole("button", { name: t("橡皮擦", "Eraser"), exact: true })
      .tap();
    const mode = t("擦除方式", "Eraser mode");
    await choose(page, mode, t("像素橡皮擦", "Pixel eraser"));
    const size = t("橡皮大小", "Eraser size");
    await choose(page, size, "96");
    for (const label of [t("缩小橡皮", "Decrease eraser size"), t("增大橡皮", "Increase eraser size")])
      await expect(page.getByRole("button", { name: label })).toBeInViewport({ ratio: 1 });
    await page.getByRole("button", { name: t("缩小橡皮", "Decrease eraser size") }).tap();
    await expect(page.getByRole("combobox", { name: size })).toHaveValue("95");
    await page.screenshot({ path: test.info().outputPath("pixel-" + width + ".png") });
    await choose(page, mode, t("对象橡皮擦", "Object eraser"));
    await expect(page.getByRole("combobox", { name: size })).toHaveValue("95");
    await choose(page, size, "2");
    await expect(page.getByRole("combobox", { name: size })).toHaveValue("2");
  });

test("erasing next to a wash leaves its history alone and clearing it leaves no blank fragments", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  await page.locator(".qk-board-brush [role=combobox]").tap();
  await page.getByRole("option", { name: "水彩笔", exact: true }).tap();
  const { x, y } = (await page.locator(".qk-board-canvas").boundingBox())!;
  await page.mouse.move(x + 250, y + 300);
  await page.mouse.down();
  await page.mouse.move(x + 600, y + 300);
  await page.mouse.up();
  const original = (await exportWhiteboard(page)).elements;
  await page.getByRole("radio", { name: "橡皮擦", exact: true }).tap();
  await choose(page, "擦除方式", "像素橡皮擦");
  await choose(page, "橡皮大小", "8");
  await page.mouse.click(x + 400, y + 321);
  expect((await exportWhiteboard(page)).elements).toEqual(original);
  await choose(page, "橡皮大小", "32");
  await page.mouse.move(x + 210, y + 300);
  await page.mouse.down();
  await page.mouse.move(x + 640, y + 300);
  await page.mouse.up();
  expect((await exportWhiteboard(page)).elements).toHaveLength(0);
  await page.getByRole("button", { name: "撤销", exact: true }).tap();
  expect((await exportWhiteboard(page)).elements).toEqual(original);
});

test("a fast pen sweep after zoom cuts the screen diameter and leaves the shape below unchanged", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Pen dispatch uses CDP.");
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  const rect = (await canvas.boundingBox())!;
  await page.getByRole("radio", { name: "矩形", exact: true }).click();
  await page.mouse.move(rect.x + 220, rect.y + 235);
  await page.mouse.down();
  await page.mouse.move(rect.x + 650, rect.y + 405);
  await page.mouse.up();
  const [background] = (await exportWhiteboard(page)).elements;
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  await choose(page, "线宽", "20");
  await page.mouse.move(rect.x + 290, rect.y + 320);
  await page.mouse.down();
  await page.mouse.move(rect.x + 570, rect.y + 320);
  await page.mouse.up();
  await page.keyboard.press("e");
  await choose(page, "擦除方式", "像素橡皮擦");
  const center = { clientX: rect.x + 430, clientY: rect.y + 320 };
  await canvas.evaluate((node, anchor) => {
    node.dispatchEvent(new WheelEvent("wheel", { ...anchor, ctrlKey: true, deltaY: -60, cancelable: true }));
  }, center);
  const client = await page.context().newCDPSession(page);
  try {
    for (const [i, dy] of [-165, 165, 165].entries()) {
      await client.send("Input.dispatchMouseEvent", {
        type: i === 2 ? "mouseReleased" : i ? "mouseMoved" : "mousePressed",
        pointerType: "pen",
        button: "left",
        buttons: i === 2 ? 0 : 1,
        force: i === 2 ? 0 : 0.6,
        x: center.clientX,
        y: center.clientY + dy
      });
    }
  } finally {
    await client.detach();
  }
  const samples = [421, 424, 430, 436, 439].map(x => [x, 320]);
  await expect.poll(() => alpha(page, samples)).toEqual([255, 0, 0, 0, 255]);
  const { elements } = await exportWhiteboard(page);
  expect(elements).toHaveLength(3);
  expect(elements[0]).toEqual(background);
  const [left, right] = elements.slice(1) as Item[];
  expect(right!.x - (left!.x + left!.width)).toBeLessThan(14);
});

test("object eraser follows the screen diameter, including after zoom and reload", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  await choose(page, "线宽", "1");
  await page.mouse.move(420, 400);
  await page.mouse.down();
  await page.mouse.move(580, 400);
  await page.mouse.up();
  const content = () => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
  const original = await content();
  const canvas = page.locator(".qk-board-canvas");
  const eraser = page.getByRole("radio", { name: "橡皮擦", exact: true });
  await eraser.click();
  const size = page.getByRole("combobox", { name: "橡皮大小" });
  await expect(size).toHaveValue("14");
  for (const zoom of [1, 2, 0.5]) {
    await canvas.evaluate((el, k) => {
      const view = window.whiteboardDemo!.getViewport!()!;
      el.dispatchEvent(new WheelEvent("wheel", {
        clientX: 500, clientY: 400, ctrlKey: true, deltaY: -Math.log(k / view.k) / 0.009, cancelable: true
      }));
    }, zoom);
    await choose(page, "橡皮大小", "2");
    await page.mouse.click(500, 405);
    expect(await content()).toEqual(original);
    await choose(page, "橡皮大小", "32");
    await page.mouse.click(500, 420);
    expect(await content()).toEqual(original);
    await page.mouse.click(500, 415);
    expect(await content()).toHaveLength(0);
    await page.getByRole("button", { name: "撤销", exact: true }).click();
    expect(await content()).toEqual(original);
  }
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeTruthy();
  await page.reload();
  await eraser.click();
  await expect(size).toHaveValue("32");
  expect(await content()).toEqual(original);
});

test("a large object tip clears adjacent strokes together without erasing the shape beneath", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "矩形", exact: true }).click();
  await page.mouse.click(500, 400);
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  for (const x of [490, 510, 536]) {
    await page.mouse.move(x, 371);
    await page.mouse.down();
    await page.mouse.move(x, 429);
    await page.mouse.up();
  }
  const content = () => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
  const before = await content();
  await page.keyboard.press("e");
  await choose(page, "橡皮大小", "32");
  await page.mouse.click(500, 400);
  expect(await content()).toEqual([before[0], before[3]]);
  await page.keyboard.press("ControlOrMeta+z");
  expect(await content()).toEqual(before);
});
