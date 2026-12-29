import { expect, test, type Locator, type Page } from "@playwright/test";
import { area, center } from "../src/board/model/geometry";
import type { Item } from "../src/board/model/types";
import { exportWhiteboard } from "./helpers";

/** @param page - Standalone workspace. @param tile - Source asset. @param x - Target client x. @param y - Target client y. */
async function drag(page: Page, tile: Locator, x: number, y: number): Promise<void> {
  await tile.hover();
  await page.mouse.down();
  await page.mouse.move(x, y, { steps: 8 });
}

test.use({ deviceScaleFactor: 2 });

test("a captured tile can hand off to the canvas and still drop exactly once at release", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  const bounds = (await canvas.boundingBox())!;
  const tile = page.getByRole("button", { name: "插入薄荷绿便签" });
  const preview = page.locator(".qk-board-placement");
  for (const transfer of [false, true]) {
    await page.locator("[data-action=library]").click();
    await tile.evaluate(el => {
      el.addEventListener("gotpointercapture", event => el.setAttribute("data-pointer", String((event as PointerEvent).pointerId)), { once: true });
    });
    await drag(page, tile, 790, 325);
    await expect(preview).toBeVisible();
    // Exercise the browser's actual capture routing, including a release retargeted to the canvas.
    await tile.evaluate((el, transfer) => {
      const pointer = Number(el.getAttribute("data-pointer"));
      if (transfer) document.querySelector(".qk-board-canvas")!.setPointerCapture(pointer);
      else el.releasePointerCapture(pointer);
    }, transfer);
    await page.mouse.move(608, 474);
    await expect(preview).toBeVisible();
    await expect.poll(async () => center((await preview.boundingBox())!).x).toBeCloseTo(608, 0);
    await page.mouse.move(421, 392);
    await page.mouse.up();
    await expect(preview).toHaveCount(0);
    const { elements } = await exportWhiteboard(page);
    expect(elements).toHaveLength(3);
    const at = center(area(elements as Item[]));
    expect(at.x).toBeCloseTo(421 - bounds.x, 0);
    expect(at.y).toBeCloseTo(392 - bounds.y, 0);
    await page.getByRole("button", { name: "撤销", exact: true }).click();
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
  }
});

test("a blocked drop explains cancellation and a fast retry on the gallery rim lands at the pointer", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-action=library]").click();
  const panel = page.locator(".qk-board-gallery");
  const tile = page.getByRole("button", { name: "插入便签", exact: true });
  const bounds = (await page.locator(".qk-board-canvas").boundingBox())!;
  const rim = (await panel.boundingBox())!.x + 4;
  const feedback = page.locator(".qk-board-drop-hint");
  await drag(page, tile, 45, 447);
  await expect(feedback).toHaveText("松开取消");
  await page.mouse.up();
  await expect(feedback).toHaveCount(0);
  await expect(panel.getByRole("status")).toContainText("未放置");
  await expect(page.getByRole("button", { name: "撤销", exact: true })).toBeDisabled();
  await tile.hover();
  await page.mouse.down();
  await page.mouse.move(rim, 447);
  await page.mouse.up();
  await expect(panel).toHaveCount(0);
  const { elements } = await exportWhiteboard(page);
  expect(elements).toHaveLength(3);
  const at = center(area(elements as Item[]));
  expect(at.x).toBeCloseTo(rim - bounds.x, 0);
  expect(at.y).toBeCloseTo(447 - bounds.y, 0);
});

test("lifted artwork stays above the gallery in both directions without intercepting a drop", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-action=library]").click();
  const tile = page.getByRole("button", { name: "插入薄荷绿便签" });
  const { x, y } = center((await tile.boundingBox())!);
  const preview = page.locator(".qk-board-placement");
  await drag(page, tile, x - 16, y + 10);
  await expect(preview).toBeVisible();
  for (const offset of [-16, 52]) {
    if (offset > 0) {
      await page.mouse.move(450, y);
      await expect.poll(async () => center((await preview.boundingBox())!).x).toBeCloseTo(450, 0);
      await page.mouse.move(x + offset, y);
    }
    await expect.poll(async () => center((await preview.boundingBox())!).x).toBeCloseTo(x + offset, 0);
    // Verify actual stacking, not just layout visibility, and restore pass-through before releasing.
    expect(
      await preview.evaluate(el => {
        const { left, top, width, height } = el.getBoundingClientRect();
        const target = () => document.elementFromPoint(left + width / 2, top + height / 2);
        if (!target()?.closest(".qk-board-gallery")) return false;
        el.style.pointerEvents = "auto";
        const above = target() === el;
        el.style.removeProperty("pointer-events");
        return above;
      })
    ).toBe(true);
  }
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect(tile).toBeVisible();
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
});

test("a drag previews the taped note and places its center under the pointer after zoom and pan", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("放大").click();
  const canvas = page.locator(".qk-board-canvas");
  const bounds = (await canvas.boundingBox())!;
  const x = Math.round(bounds.x + bounds.width / 2),
    y = Math.round(bounds.y + bounds.height / 2);
  await page.mouse.move(x, y);
  await page.mouse.down({ button: "middle" });
  await page.mouse.move(x + 70, y - 30);
  await page.mouse.up({ button: "middle" });
  await button("素材库").click();
  await drag(page, button("插入便签"), x - 260, y + 100);
  const preview = page.locator(".qk-board-placement");
  await expect(preview).toBeVisible();
  await expect(button("撤销")).toBeDisabled();
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft())).toBeNull();
  const painted = await preview.evaluate(node => {
    const c = node as HTMLCanvasElement;
    const pixels = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
    let paper = 0,
      tape = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      if (pixels[i] === 255 && pixels[i + 1] === 237 && pixels[i + 2] === 155) paper++;
      if (pixels[i + 3]! > 190 && pixels[i + 3]! < 222 && pixels[i]! > 230 && pixels[i + 2]! > 190) tape++;
    }
    return { paper, tape };
  });
  expect(painted.paper).toBeGreaterThan(5000);
  expect(painted.tape).toBeGreaterThan(200);
  await page.mouse.move(x - 150, y + 70);
  await expect.poll(async () => center((await preview.boundingBox())!).x).toBeCloseTo(x - 150, 0);
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect(button("重置缩放")).toHaveText("125%");
  const items = (await exportWhiteboard(page)).elements as Item[];
  expect(items).toHaveLength(3);
  expect(items[0]).toMatchObject({ backgroundColor: "#ffed9b", angle: -0.06, width: 212, height: 150 });
  expect(items[1]).toMatchObject({ text: "想法", containerId: items[0]!.id });
  expect(items[2]).toMatchObject({ backgroundColor: "#ede2c9", opacity: 82, angle: -0.12 });
  expect(items[0]!.groupIds).toHaveLength(1);
  expect(items.every(item => JSON.stringify(item.groupIds) === JSON.stringify(items[0]!.groupIds))).toBe(true);
  const drop = center(area(items));
  expect(drop.x).toBeCloseTo(bounds.width / 2 - 220 / 1.25, 0);
  expect(drop.y).toBeCloseTo(bounds.height / 2 + 100 / 1.25, 0);
  await button("撤销").click();
  expect((await exportWhiteboard(page)).elements).toEqual([]);
  await button("重做").click();
  await page.mouse.click(x - 150, y + 70);
  await button("填充").click();
  await button("#3E63DD").click();
  const tinted = (await exportWhiteboard(page)).elements;
  expect(tinted[0]).toMatchObject({ backgroundColor: expect.stringMatching(/^#3e63dd$/i) });
  expect(tinted[2]).toMatchObject({ backgroundColor: "#ede2c9" });
});

test("rejects drops over controls, outside, on Escape or after losing write access", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-action=library]").click();
  const tile = page.getByRole("button", { name: "插入便签", exact: true });
  const preview = page.locator(".qk-board-placement");
  for (const [x, y] of [
    [1200, 450],
    [500, 10],
    [45, 447]
  ] as const) {
    await drag(page, tile, 300, 450);
    await expect(preview).toBeVisible();
    await page.mouse.move(x, y);
    await page.mouse.up();
    await expect(preview).toHaveCount(0);
    await expect(tile).toBeVisible();
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
  }
  await drag(page, tile, 300, 350);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect(tile).toBeVisible();
  await drag(page, tile, 300, 420);
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  await page.mouse.up();
  await expect(preview).toHaveCount(0);
  await expect(tile).toHaveCount(0);
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
});

test("search results and every library action fit narrow portrait, short landscape and wide boards", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-action=library]").click();
  const gallery = page.locator(".qk-board-gallery");
  for (const [width, height] of [
    [568, 320],
    [380, 396],
    [490, 320],
    [844, 390],
    [320, 568],
    [390, 844],
    [720, 640],
    [1024, 768],
    [1920, 1080]
  ] as const) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        gallery.evaluate(el => {
          const grid = el.querySelector<HTMLElement>(".qk-board-grid")!;
          const card = el.querySelector<HTMLElement>(".qk-board-cell")!;
          return el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1 && grid.clientHeight >= card.offsetHeight;
        })
      )
      .toBe(true);
    const grid = (await gallery.locator(".qk-board-grid").boundingBox())!;
    const tiles = await gallery.locator(".qk-board-tile").evaluateAll(els => els.slice(0, 3).map(e => e.getBoundingClientRect().top));
    if (width >= 1440) expect(new Set(tiles).size).toBe(1);
    if (width === 390) expect(grid.y).toBeGreaterThan(height / 3);
  }
  await gallery.getByRole("searchbox").fill("胶带");
  await expect(gallery.locator(".qk-board-tile")).toHaveCount(4);
  await gallery.getByRole("button", { name: "插入胶带" }).press("Enter");
  const items = (await exportWhiteboard(page)).elements;
  expect(items).toHaveLength(1);
  expect(items[0]).toMatchObject({ backgroundColor: "#ede2c9", opacity: 82 });
});

test("resizing preserves manual page centers and continuously fits a page in fit mode", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("放大").click();
  await button("素材库").click();
  await button("插入便签").click();
  await button("新增页面").click();
  await button("素材库").click();
  await button("创作模板").click();
  await button("插入竖版封面").click();
  await page.evaluate(() => window.whiteboardDemo!.fit());
  const source = await page.evaluate(() => window.whiteboardDemo!.getScene());
  await page.setViewportSize({ width: 390, height: 844 });
  const zoom = button("缩放选项");
  await expect.poll(async () => parseInt((await zoom.innerText())!)).toBeLessThan(125);
  await page.setViewportSize({ width: 568, height: 320 });
  await expect.poll(async () => parseInt((await zoom.innerText())!)).toBeLessThan(45);
  await page.setViewportSize({ width: 768, height: 900 });
  await button("上一页").click();
  await expect(button("重置缩放")).toHaveText("125%");
  await page.setViewportSize({ width: 390, height: 844 });
  const canvas = page.locator(".qk-board-canvas");
  // Sample inside the paper but clear of the text to verify the actual newly centered pixels.
  await expect
    .poll(() =>
      canvas.evaluate(el => {
        const c = el as HTMLCanvasElement;
        return Array.from(c.getContext("2d")!.getImageData(c.width / 2 + 100, c.height / 2, 1, 1).data);
      })
    )
    .toEqual([255, 237, 155, 255]);
  await expect(zoom).toHaveText("125%");
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(source);
});

test("consecutive clicks place the entire asset beside earlier ones even after zoom", async ({page}) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("放大").click();
  for (const name of ["便签", "薄荷绿便签", "蜜桃橙便签"]) {
    await button("素材库").click();
    await button("插入" + name).click();
  }
  const { elements } = await exportWhiteboard(page);
  const boxes = [0, 3, 6].map(index => area(elements.slice(index, index + 3) as Item[]));
  for (const [i, box] of boxes.entries()) {
    for (const other of boxes.slice(i + 1))
      expect(box.x + box.width <= other.x || other.x + other.width <= box.x ||
        box.y + box.height <= other.y || other.y + other.height <= box.y).toBe(true);
  }
  await button("撤销").click();
  expect((await exportWhiteboard(page)).elements).toEqual(elements.slice(0, 6));
});
