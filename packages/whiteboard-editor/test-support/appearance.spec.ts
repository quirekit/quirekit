import { test, expect, type Page } from "@playwright/test";
import { exportWhiteboard } from "./helpers";

/** @param page - A mounted board. @returns Encoded preview from the actual export renderer. */
async function preview(page: Page) {
  return page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).preview.dataUrl);
}

/** @param page - Current board. @param property - Shared style row. @param index - Preset index. */
async function pick(page: Page, property: string, index: number): Promise<void> {
  const row = page.locator('[data-property="' + property + '"]');
  await row.locator("label").nth(index).click();
  await expect(row.locator("input").nth(index)).toBeChecked();
}

test("edit an imported Excalidraw diamond and keep every style across source, redraw, undo and PNG", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const canvas = page.locator(".qk-board-canvas");
  await canvas.waitFor();
  const imported = {
    type: "excalidraw",
    version: 2,
    source: "style-fixture",
    elements: [
      {
        id: "shape",
        type: "diamond",
        x: 220,
        y: 260,
        width: 200,
        height: 150,
        strokeColor: "#253753",
        backgroundColor: "#f96a42",
        strokeStyle: "dashed",
        fillStyle: "hachure",
        strokeWidth: 2,
        opacity: 75,
        roughness: 1,
        seed: 1234,
        angle: 0,
        frameId: null,
        roundness: null,
        groupIds: [],
        version: 1,
        versionNonce: 4,
        isDeleted: false,
        boundElements: null,
        updated: 0,
        link: null,
        locked: false,
        customData: { other: 42 }
      }
    ],
    appState: { viewBackgroundColor: "#ffffff" },
    files: {}
  };
  await page.locator('input[type=file][accept*="excalidraw"]').setInputFiles({
    name: "diamond.excalidraw",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(imported))
  });
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[0]?.id)).toBe("shape");
  const original = await preview(page);
  await page.locator(".qk-board").focus();
  await page.keyboard.press("ControlOrMeta+a");
  await button("图形样式").click();
  const panel = page.locator(".qk-board-surface");
  await expect(panel).toBeVisible();
  const box = (await panel.boundingBox())!,
    rect = (await canvas.boundingBox())!;
  expect(box.x + box.width < rect.x + rect.width / 2 || box.x > rect.x + rect.width / 2).toBe(true);
  await expect(panel.locator("[data-property=fillStyle] input").nth(2)).toBeChecked();
  await expect(panel.locator("[data-property=strokeStyle] input").nth(1)).toBeChecked();
  await expect(panel.locator("[data-property=opacity] input").nth(2)).toBeChecked();
  await pick(page, "fillStyle", 3);
  const crossed = await preview(page);
  expect(crossed === original).toBe(false);
  await pick(page, "strokeStyle", 2);
  await pick(page, "roughness", 2);
  await pick(page, "roundness", 1);
  await pick(page, "opacity", 1);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();
  const saved = await exportWhiteboard(page);
  expect(saved.elements[0]).toMatchObject({
    fillStyle: "cross-hatch",
    strokeStyle: "dotted",
    roughness: 2,
    opacity: 50,
    seed: 1234,
    roundness: { type: 2 },
    backgroundColor: "#f96a42",
    customData: { other: 42 }
  });
  const changed = await preview(page);
  await button("撤销").click();
  expect((await exportWhiteboard(page)).elements[0]).toMatchObject({ opacity: 75, roughness: 2 });
  await page.evaluate((data) => window.whiteboardDemo!.importScene(data), JSON.stringify(saved));
  expect((await preview(page)) === changed).toBe(true);
  expect((await exportWhiteboard(page)).elements).toEqual(saved.elements);
});

test("the brush swatches draw fourteen editable strokes and keep individual defaults", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas"),
    rect = (await canvas.boundingBox())!;
  await page.getByRole("radio", { name: "画笔" }).click();
  const picker = page.locator(".qk-board-brush [role=combobox]");
  for (const [i, name] of ["签字笔", "软笔", "马克笔", "荧光笔", "铅笔", "书法笔", "水彩笔", "钢笔", "毛笔", "粉笔", "蜡笔", "干刷", "排刷", "喷枪", "签字笔"].entries()) {
    await picker.click();
    await expect(page.getByRole("option").locator(".qk-board-brush-sample")).toHaveCount(14);
    await page.getByRole("option", { name, exact: true }).click();
    if (!i) await page.getByRole("button", { name: "加粗线条" }).click();
    const y = rect.y + 150 + i * 41;
    await page.mouse.move(rect.x + 400, y);
    await page.mouse.down();
    for (let j = 1; j <= 16; j++) await page.mouse.move(rect.x + 400 + 15 * j, y + 20 * Math.sin(j / 3));
    await page.mouse.up();
  }
  const saved = await exportWhiteboard(page);
  expect(saved.elements).toHaveLength(15);
  for (const [i, name] of ["pen", "brush", "marker", "highlighter", "pencil", "calligraphy", "watercolor", "fountain", "inkWash", "chalk", "crayon", "dry", "flat", "spray", "pen"].entries())
    expect(saved.elements[i]).toMatchObject({
      type: "freedraw",
      customData: { quirekitBrush: name },
      strokeWidth: [4, 8, 10, 18, 5, 12, 24, 4, 16, 12, 14, 18, 20, 24, 4][i],
      opacity: i === 3 ? 42 : 100,
      simulatePressure: true
    });
  const png = await preview(page);
  await page.evaluate((data) => window.whiteboardDemo!.importScene(data), JSON.stringify(saved));
  expect((await preview(page)) === png).toBe(true);
  expect((await exportWhiteboard(page)).elements).toEqual(saved.elements);
});

test("an ellipse's zigzag hatching stays inside the unrotated boundary in the rendered PNG", async ({ page }) => {
  await page.goto("/");
  await page.locator(".qk-board-canvas").waitFor();
  const stats = await page.evaluate(async () => {
    const api = window.whiteboardDemo!;
    const base = await api.getScene();
    const ellipse = {
      id: "ink",
      type: "ellipse",
      x: 0,
      y: 0,
      width: 188,
      height: 162,
      backgroundColor: "#0a5421",
      fillStyle: "zigzag",
      strokeWidth: 4,
      strokeColor: "transparent",
      roughness: 0,
      seed: 124
    };
    await api.importScene(JSON.stringify({ ...base, elements: [ellipse] }));
    const { preview } = await api.snapshot();
    const image = new Image();
    image.src = preview.dataUrl;
    await image.decode();
    const surface = document.createElement("canvas");
    surface.width = image.naturalWidth;
    surface.height = image.naturalHeight;
    const ctx = surface.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    const { width, height } = surface,
      pixels = ctx.getImageData(0, 0, width, height).data;
    const k = width / (ellipse.width + 48);
    let inside = 0,
      outside = 0;
    for (let y = 0; y < height; y++)
      for (let x = 0; x < width; x++) {
        if (pixels[(y * width + x) * 4]! > 125) continue;
        const r = Math.hypot((x + 0.5 - width / 2) / (94 * k), (y + 0.5 - height / 2) / (81 * k));
        if (r < 1) inside++;
        if (r > 1.005) outside++;
      }
    return { inside, outside };
  });
  expect(stats.inside).toBeGreaterThan(2000);
  expect(stats.outside).toBe(0);
});

test.describe("compact toolbar", () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  test("the compact appearance panel stays clear of the shape and exposes the other properties", async ({ page }) => {
    await page.goto("/");
    const canvas = page.locator(".qk-board-canvas");
    await page.getByRole("button", { name: "全部绘图工具" }).tap();
    await page.locator(".qk-board-palette").getByRole("button", { name: "矩形", exact: true }).tap();
    await canvas.tap();
    await page.getByRole("button", { name: "图形样式", exact: true }).tap();
    const panel = page.locator(".qk-board-surface");
    await expect(panel).toBeVisible();
    const bounds = (await canvas.boundingBox())!;
    await expect
      .poll(async () => {
        const rect = (await panel.boundingBox())!;
        return rect.y + rect.height < bounds.y + bounds.height / 2 - 56 || rect.y > bounds.y + bounds.height / 2 + 56;
      })
      .toBe(true);
    await panel.getByRole("combobox").tap();
    await page.getByRole("option", { name: "不透明度" }).tap();
    await panel.getByText("75%", { exact: true }).tap();
    await expect(panel.locator("input:checked")).toHaveValue("75");
    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });
});
