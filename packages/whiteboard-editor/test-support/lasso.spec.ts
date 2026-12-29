import { expect, test, type Page } from "@playwright/test";

test.use({ hasTouch: true });

/** @param page - Live editor. @param points - Pointer positions in CSS pixels. */
async function draw(page: Page, points: [number, number][]): Promise<void> {
  await page.mouse.move(...points[0]!);
  await page.mouse.down();
  for (const [x, y] of points.slice(1)) await page.mouse.move(x, y, { steps: 3 });
  await page.mouse.up();
}

/** @param page - Live editor. @returns Stable scene items in paint order. */
function items(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
}

/** @param page - Live editor. @returns Selection in the editor, independent of the painted contour. */
function selection(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
}

test("a freehand loop moves from the gap, keeps its actions and excludes the notch", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  for (const x of [400, 600, 500]) await draw(page, [[x, 360], [x + 20, 395]]);
  const before = await items(page);
  const ids = before.slice(0, 2).map(item => item.id);
  await page.getByRole("radio", { name: "套索", exact: true }).click();
  await draw(page, [[345, 390], [390, 270], [610, 270], [669, 382], [600, 430], [505, 329], [402, 430]]);
  await expect.poll(() => selection(page)).toEqual(ids);
  await page.screenshot({ path: test.info().outputPath("loop.png") });
  await draw(page, [[505, 295], [585, 395]]);
  const moved = await items(page);
  expect(moved.map((e, i) => [Number(e.x) - Number(before[i]!.x), Number(e.y) - Number(before[i]!.y)]))
    .toEqual([[80, 100], [80, 100], [0, 0]]);
  await expect(page.locator(".qk-board-handles")).toBeHidden();
  await page.mouse.click(585, 395, { button: "right" });
  await expect(page.getByRole("menuitem", { name: "组合", exact: true })).toBeVisible();
  await page.keyboard.press("Escape");
  expect(await selection(page)).toEqual(ids);
  await page.keyboard.press("ArrowRight");
  await draw(page, [[586, 395], [612, 395]]);
  expect((await items(page)).map((e, i) => Number(e.x) - Number(moved[i]!.x))).toEqual([27, 27, 0]);
  await page.keyboard.press("v");
  await expect(page.locator(".qk-board-handles")).toBeVisible();
  expect(await selection(page)).toEqual(ids);
  await page.keyboard.press("Escape");
  expect(await selection(page)).toEqual([]);
  await page.keyboard.press("ControlOrMeta+z");
  expect((await items(page)).map((e, i) => Number(e.x) - Number(moved[i]!.x))).toEqual([1, 1, 0]);
});

test("reselect, zoom, group, duplicate and delete the intended ink only", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  for (const x of [330, 460, 610]) await draw(page, [[x, 412], [x + 23, 463]]);
  const original = await items(page);
  await page.keyboard.press("q");
  await draw(page, [[280, 415], [350, 357], [395, 429], [355, 497]]);
  expect(await selection(page)).toEqual([original[0]!.id]);
  await draw(page, [[411, 403], [510, 332], [660, 360], [690, 455], [543, 525], [424, 485]]);
  const ids = original.slice(1).map(e => e.id);
  expect(await selection(page)).toEqual(ids);
  await page.getByRole("button", { name: "组合", exact: true }).click();
  await expect(page.getByRole("button", { name: "取消组合", exact: true })).toBeVisible();
  await page.locator(".qk-board-canvas").evaluate(el =>
    el.dispatchEvent(new WheelEvent("wheel", { ctrlKey: true, clientX: 540, clientY: 429, deltaY: -Math.log(2) / .009, cancelable: true }))
  );
  await draw(page, [[540, 429], [600, 469]]);
  const after = await items(page);
  expect(after.map((e, i) => Math.round(Number(e.x) - Number(original[i]!.x)))).toEqual([0, 30, 30]);
  expect(after[1]!.groupIds).toEqual(after[2]!.groupIds);
  await page.getByRole("button", { name: "创建副本", exact: true }).click();
  expect(await items(page)).toHaveLength(5);
  await page.getByRole("button", { name: "删除", exact: true }).click();
  expect(await items(page)).toEqual(after);
  await page.keyboard.press("q");
  await draw(page, [[310, 290], [245, 238], [241, 430], [314, 495]]);
  expect(await selection(page)).toEqual([]);
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeTruthy();
  await page.reload();
  await page.locator(".qk-board-canvas").waitFor();
  expect(await items(page)).toEqual(after);
  expect(await selection(page)).toEqual([]);
});

for (const width of [320, 390]) {
  test("lasso on a phone can move, cancel, long press and transform at " + width, async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Continuous touch dispatch requires CDP.");
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto("/");
    const client = await page.context().newCDPSession(page);
    /** @param phase - Gesture phase. @param point - Active finger, in viewport pixels. */
    async function touch(phase: "touchStart" | "touchMove" | "touchEnd" | "touchCancel", point?: number[]) {
      await client.send("Input.dispatchTouchEvent", { type: phase, touchPoints: point ? [{ x: point[0]!, y: point[1]! }] : [] });
    }
    /** @param points - Stroke with its release. */
    async function trace(points: number[][]) {
      await touch("touchStart", points[0]);
      for (const point of points.slice(1)) await touch("touchMove", point);
      await touch("touchEnd");
    }
    try {
      await page.getByRole("radio", { name: "画笔", exact: true }).tap();
      for (const x of [82, 208]) await trace([[x, 270], [x + 15, 311]]);
      const before = await items(page);
      await page.getByRole("button", { name: "全部绘图工具" }).tap();
      await page.locator(".qk-board-palette").getByRole("button", { name: "套索", exact: true }).tap();
      await trace([[46, 279], [95, 233], [226, 233], [266, 285], [221, 350], [96, 348], [47, 300]]);
      expect(await selection(page)).toEqual(before.map(e => e.id));
      await expect(page.locator(".qk-board-handles")).toBeHidden();
      const bar = page.locator(".qk-board-style");
      const collapse = bar.getByRole("button", { name: "收起属性栏" });
      const expand = bar.getByRole("button", { name: "展开属性栏" });
      const next = bar.locator('[data-qk-toolbar-scroll="next"]');
      await expect.poll(async () => (await bar.boundingBox())!.height).toBeLessThanOrEqual(54);
      await expect(next).toBeEnabled();
      await page.screenshot({ path: test.info().outputPath("loop-" + width + ".png") });
      await next.tap();
      const menu = bar.locator(".qk-board-selection-menu");
      await expect(menu).toBeInViewport({ ratio: 1 });
      await expect(next).toBeDisabled();
      await page.screenshot({ path: test.info().outputPath("next-" + width + ".png") });
      const viewport = bar.locator("[data-qk-toolbar-viewport]");
      const track = (await viewport.boundingBox())!;
      const cy = Math.round(track.y + track.height / 2);
      await trace([14, 36, 67, 101, 139, 173].map(delta => [Math.floor(track.x) + delta, cy]));
      await expect(bar.locator('[data-qk-toolbar-scroll="previous"]')).toBeDisabled();
      expect(await items(page)).toEqual(before);
      await next.tap();
      await expect(next).toBeDisabled();
      await collapse.tap();
      await expect(expand).toBeVisible();
      const tab = (await bar.boundingBox())!;
      expect(tab.width).toBeLessThanOrEqual(48);
      expect(tab.x + tab.width).toBeCloseTo(width, 0);
      await page.screenshot({ path: test.info().outputPath("fold-" + width + ".png") });
      await touch("touchStart", [150, 285]);
      await touch("touchMove", [205, 277]);
      await touch("touchCancel");
      expect(await items(page)).toEqual(before);
      await trace([[150, 285], [185, 305]]);
      const after = await items(page);
      expect(after.map((e, i) => Math.round(Number(e.x) - Number(before[i]!.x)))).toEqual([35, 35]);
      await expect(expand).toBeVisible();
      await expand.tap();
      await expect(collapse).toBeVisible();
      expect(await selection(page)).toEqual(before.map(e => e.id));
      await touch("touchStart", [182, 306]);
      // Finishing the toolbar's own scroll must not suppress a simultaneous hold on the canvas.
      await bar.locator("[data-qk-toolbar-viewport]").evaluate(el => el.dispatchEvent(new Event("scroll")));
      const transform = page.getByRole("menuitem", { name: "调整大小和旋转" });
      await expect(transform).toBeVisible();
      await touch("touchEnd");
      await transform.tap();
      await expect(page.locator(".qk-board-handles")).toBeVisible();
      expect(await selection(page)).toEqual(before.map(e => e.id));
      await page.touchscreen.tap(37, 379);
      expect(await selection(page)).toEqual([]);
    } finally {
      await client.detach();
    }
  });
}

test("Alt drag retains only the new loop and double clicking its gap never inserts text", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  for (const x of [420, 590]) await draw(page, [[x, 360], [x + 20, 395]]);
  const original = await items(page);
  await page.keyboard.press("q");
  await draw(page, [[370, 350], [500, 270], [655, 325], [600, 450], [410, 461]]);
  await page.mouse.dblclick(510, 320);
  expect(await selection(page)).toEqual(original.map(item => item.id));
  await expect(page.getByRole("radio", { name: "套索", exact: true })).toBeChecked();
  await page.keyboard.down("Alt");
  await draw(page, [[510, 320], [510, 515]]);
  await page.keyboard.up("Alt");
  const copies = (await items(page)).slice(2);
  expect(copies).toHaveLength(2);
  expect(await selection(page)).toEqual(copies.map(item => item.id));
  await expect(page.locator(".qk-board-handles")).toBeHidden();
  await draw(page, [[510, 515], [560, 515]]);
  const moved = await items(page);
  expect(moved.slice(0, 2)).toEqual(original);
  expect(moved.slice(2).map((item, i) => Number(item.x) - Number(copies[i]!.x))).toEqual([50, 50]);
  await page.mouse.click(510, 320);
  expect(await selection(page)).toEqual([]);
});

test("the folded strip leaves its former area writable and stays reachable on a tablet", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  const bar = page.locator(".qk-board-style");
  const fold = bar.getByRole("button", { name: "收起属性栏" });
  const expand = bar.getByRole("button", { name: "展开属性栏" });
  const brush = bar.getByRole("combobox", { name: "笔刷", exact: true });
  await expect(brush).toBeInViewport({ ratio: 1 });
  const { x, y, width, height } = (await brush.boundingBox())!;
  await fold.tap();
  await expect(brush).toBeHidden();
  await page.touchscreen.tap(x + width / 2, y + height / 2);
  await expect.poll(() => items(page)).toHaveLength(1);
  await expect(expand).toBeVisible();
  await page.setViewportSize({ width: 820, height: 1180 });
  await expect(expand).toBeInViewport({ ratio: 1 });
  await expand.tap();
  await expect(brush).toBeInViewport({ ratio: 1 });
  await expect(bar.locator("[data-qk-toolbar-scroll]:visible")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(fold).toBeInViewport({ ratio: 1 });
  expect(await items(page)).toHaveLength(1);
});
