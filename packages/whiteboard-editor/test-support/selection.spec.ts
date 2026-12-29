import { expect, test } from "@playwright/test";
import { pageProperties } from "./helpers";

test("off-axis scrolling and vertical momentum only pan, pinch zooms around the pointer", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  const views = await canvas.evaluate(el => {
    const api = window.whiteboardDemo!;
    api.restoreViewport!({ point: { x: 0, y: 0 }, k: 1 });
    const rect = el.getBoundingClientRect();
    const clientX = rect.left + rect.width / 2 + 100,
      clientY = rect.top + rect.height / 2;
    const result = [];
    for (const [deltaX, deltaY] of [
      [6, 21],
      [0, 12],
      [-2, 8],
      [0, 7],
      [0, 1]
    ] as const) {
      el.dispatchEvent(new WheelEvent("wheel", { deltaX, deltaY, clientX, clientY, cancelable: true }));
      result.push(api.getViewport!());
    }
    el.dispatchEvent(new WheelEvent("wheel", { deltaX: 2, deltaY: -20, ctrlKey: true, clientX, clientY, cancelable: true }));
    result.push(api.getViewport!());
    return result;
  });
  expect(views.slice(0, 5).map(v => v!.k)).toEqual([1, 1, 1, 1, 1]);
  expect(views[4]!.point).toEqual({ x: 4, y: 49 });
  expect(views[5]!.k).toBeGreaterThan(1);
  expect(views[5]!.point.x + 100 / views[5]!.k).toBeCloseTo(104);
  expect(views[5]!.point.y).toBeCloseTo(49);
});

test("box-select from inside an object, move the selection, tap to add or remove", async ({ page }) => {
  await page.goto("/");
  const draw = page.getByRole("radio", { name: "矩形", exact: true });
  for (const x of [310, 610, 920]) {
    await draw.click();
    await page.mouse.click(x, 310);
  }
  const multi = page.getByRole("radio", { name: "框选与多选", exact: true });
  const ids = () => page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
  const before = await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
  await multi.click();
  await page.mouse.move(310, 310);
  await page.mouse.down();
  await page.mouse.move(710, 400, { steps: 5 });
  await page.mouse.up();
  expect(await ids()).toEqual(before.slice(0, 2).map(e => e.id));
  await page.mouse.move(310, 310);
  await page.mouse.down();
  await page.mouse.move(353, 321, { steps: 5 });
  await page.mouse.up();
  const after = await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
  expect(after.map((e, i) => Number(e.x) - Number(before[i]!.x))).toEqual([43, 43, 0]);
  await multi.click();
  await page.mouse.click(920, 310);
  expect(await ids()).toHaveLength(3);
  await page.mouse.click(353, 321);
  expect(await ids()).toEqual(after.slice(1).map(e => e.id));
  await page.keyboard.press("v");
  expect(await ids()).toHaveLength(2);
});

test("a partition does not swallow a marquee inside it and floating buttons continue the scroll", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  const origin = (await canvas.boundingBox())!;
  /** @param from - Local start. @param to - Local end. */
  async function drag(from: number[], to: number[]) {
    await page.mouse.move(origin.x + from[0]!, origin.y + from[1]!);
    await page.mouse.down();
    await page.mouse.move(origin.x + to[0]!, origin.y + to[1]!, { steps: 5 });
    await page.mouse.up();
  }
  for (const x of [420, 465, 710]) {
    await page.getByRole("radio", { name: "直线", exact: true }).click();
    await drag([x, 270], [x + 28, 230]);
  }
  await page.getByRole("radio", { name: "分组框", exact: true }).click();
  await drag([220, 106], [880, 425]);
  await page.keyboard.press("Escape");
  await drag([390, 206], [525, 300]);
  const items = await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(items.slice(0, 2).map(e => e.id));
  const style = page.locator(".qk-board-style");
  const camera = () => page.evaluate(() => window.whiteboardDemo!.getViewport!()!);
  const initial = await camera();
  await style
    .locator("button")
    .first()
    .evaluate(el => el.dispatchEvent(new WheelEvent("wheel", { deltaX: 7, deltaY: 22, bubbles: true, cancelable: true })));
  expect(await camera()).toMatchObject({
    k: initial.k,
    point: { x: initial.point.x + 7 / initial.k, y: initial.point.y + 22 / initial.k }
  });
  await style.getByRole("button", { name: "组合", exact: true }).click();
  await style.getByRole("button", { name: "取消组合", exact: true }).waitFor();
  await style.getByRole("button", { name: "创建素材", exact: true }).click();
  const gallery = page.locator(".qk-board-gallery");
  await gallery.getByLabel("素材名称").fill("两条线");
  await gallery.getByLabel("素材分组").fill("标注");
  await gallery.getByRole("button", { name: "创建", exact: true }).click();
  await page.reload();
  await page.locator("[data-action=library]").click();
  await gallery.getByText(/^我的素材/).click();
  await gallery.getByRole("button", { name: "标注", exact: true }).click();
  await gallery.getByRole("button", { name: "插入两条线" }).click();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toHaveLength(2);
  await style.getByRole("button", { name: "取消组合", exact: true }).click();
  await expect(style.getByRole("button", { name: "组合", exact: true })).toBeVisible();
});

test("sliding across line controls retains pan momentum and a WebKit gesture only zooms once", async ({ page }) => {
  await page.goto("/");
  await page.locator("[data-action=library]").click();
  await page.getByRole("button", { name: "插入卷曲箭头", exact: true }).click();
  const bar = page.locator(".qk-board-style");
  const camera = () => page.evaluate(() => window.whiteboardDemo!.getViewport!()!);
  const initial = await camera();
  await page.getByRole("button", { name: "减细线条", exact: true }).hover();
  for (const dy of [1, 4, 8, 18, 11]) await page.mouse.wheel(0, dy);
  await expect.poll(async () => Math.round(((await camera()).point.y - initial.point.y) * initial.k)).toBe(42);
  expect((await camera()).k).toBe(initial.k);
  await bar.evaluate(el => {
    const rect = el.getBoundingClientRect();
    const target = el.querySelector("button")!;
    for (const [name, scale] of [
      ["gesturestart", 1],
      ["gesturechange", 1.1],
      ["gesturechange", 1.25],
      ["gestureend", 1.25]
    ] as const) {
      target.dispatchEvent(
        Object.assign(new MouseEvent(name, { bubbles: true, cancelable: true, clientX: rect.left, clientY: rect.top }), { scale })
      );
      if (name === "gesturechange")
        target.dispatchEvent(new WheelEvent("wheel", { deltaY: -11, ctrlKey: true, bubbles: true, cancelable: true }));
    }
  });
  expect((await camera()).k).toBeCloseTo(1.25 * initial.k);
  for (const width of [1440, 770, 416, 390, 320]) {
    await page.setViewportSize({ width, height: 820 });
    await expect.poll(() => bar.evaluate(el => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const menu = bar.locator(".qk-board-selection-menu");
    if (width <= 416) {
      await expect.poll(async () => (await bar.boundingBox())!.height).toBeLessThanOrEqual(54);
      await pageProperties(page, "next");
      await expect(menu).toBeInViewport({ ratio: 1 });
      await pageProperties(page, "previous");
      await expect(bar.getByRole("combobox", { name: "连线路径" })).toBeInViewport({ ratio: 1 });
    } else await expect(menu).toBeInViewport({ ratio: 1 });
  }
});
