import { expect, test, type Locator } from "@playwright/test";

test.use({ isMobile: true, hasTouch: true, viewport: { width: 820, height: 1180 }, deviceScaleFactor: 2 });

test("a tablet tap on the brush reaches the pen list independently of the width control", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  const brush = page.locator(".qk-board-brush [role=combobox]");
  const width = page.locator(".qk-board-size [role=combobox]");
  // Tap the visible label, including when a neighbouring transparent target overlaps it.
  const box = (await brush.boundingBox())!;
  await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
  await expect(brush).toHaveAttribute("aria-expanded", "true");
  await expect(width).toHaveAttribute("aria-expanded", "false");
  await page.getByRole("option", { name: "软笔", exact: true }).tap();
  await page.locator(".qk-board-canvas").tap();
  const elements = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect(elements).toMatchObject([{ type: "freedraw", customData: { quirekitBrush: "brush" } }]);
});

/** @param canvas - Native drawing surface. @returns The frame's actual scene-to-CSS transform, independent of display density. */
function projection(canvas: Locator) {
  return canvas.evaluate(element => {
    const c = element as HTMLCanvasElement;
    const transform = c.getContext("2d")!.getTransform();
    const ratio = c.width / c.clientWidth;
    return {
      x: Math.round(transform.e / ratio),
      y: Math.round(transform.f / ratio),
      percent: Math.round(transform.a * 100 / ratio)
    };
  });
}

test("two fingers pan and scale about the moving midpoint without losing selection or changing the page", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("素材库").tap();
  await button("插入薄荷绿便签").tap();
  const before = await page.evaluate(() => window.whiteboardDemo!.getScene());
  const canvas = page.locator(".qk-board-canvas"), rect = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const contact = (id: number, x: number, y: number) => ({ id, x: rect.x + x, y: rect.y + y });
  try {
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [contact(1, 200, 260), contact(2, 400, 260)] });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [contact(1, 200, 330), contact(2, 400, 330)] });
    await expect.poll(() => projection(canvas)).toEqual({ x: 0, y: 70, percent: 100 });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [contact(1, 170, 350), contact(2, 470, 350)] });
    // Scene point (300,260) must now lie at (320,350), regardless of the order of pointer updates.
    await expect.poll(() => projection(canvas)).toEqual({ x: -130, y: -40, percent: 150 });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [contact(2, 470, 350)] });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [contact(1, 200, 370)] });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(() => projection(canvas)).toEqual({ x: -100, y: -20, percent: 150 });
    await expect(page.locator(".qk-board")).toHaveAttribute("data-selection", "");
    expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(before);
    await button("撤销").tap();
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
  } finally {
    await client.detach();
  }
});

test("a pen stroke survives a second touch and its cancellation", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔" }).tap();
  const rect = (await page.locator(".qk-board-canvas").boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const pen = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number) => client.send("Input.dispatchMouseEvent", {
    type, x: rect.x + x, y: rect.y + 300, pointerType: "pen", force: type === "mouseReleased" ? 0 : x / 500, button: "left", buttons: type === "mouseReleased" ? 0 : 1
  });
  try {
    await pen("mousePressed", 180);
    await pen("mouseMoved", 255);
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: rect.x + 340, y: rect.y + 510 }] });
    await pen("mouseMoved", 380);
    await client.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await pen("mouseReleased", 445);
    const elements = await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements);
    expect(elements).toHaveLength(1);
    expect(elements![0]).toMatchObject({type:"freedraw", x:180, width:265, simulatePressure:false});
    expect(elements![0]!.pressures).toHaveLength((elements![0]!.points as unknown[]).length);
    const pressures = elements![0]!.pressures as number[];
    expect(pressures[0]).toBeCloseTo(.36, 2);
    expect(pressures.at(-1)).toBeCloseTo(.76, 2);
    await page.getByRole("button", { name: "撤销", exact: true }).tap();
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
  } finally {
    await client.detach();
  }
});

test("a selected note and its font controls remain usable on rotation to a short landscape", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("文件").tap();
  await page.getByRole("menuitem", { name: "素材库", exact: true }).tap();
  await button("插入便签").tap();
  const source = await page.evaluate(() => window.whiteboardDemo!.getScene());
  const canvas = page.locator(".qk-board-canvas");
  // Host chrome varies by integration. Match the usable 181px of a 568×320 phone.
  const header = await page.evaluate(() => innerHeight - document.querySelector(".qk-board")!.clientHeight);
  const landscape = { width: 568, height: 181 + header };
  await page.setViewportSize(landscape);
  await expect.poll(async () => (await projection(canvas)).percent).toBeLessThan(100);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await projection(canvas)).percent).toBe(100);
  await page.setViewportSize(landscape);
  await expect.poll(async () => (await projection(canvas)).percent).toBeLessThan(100);
  await button("增大字号").tap({ timeout: 3000 });
  await expect(page.locator(".qk-board-size input[role=combobox]")).toHaveValue("23");
  await button("撤销").tap();
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(source);
});

test("a pinch with the text tool does not open a keyboard, the next tap still edits", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".qk-whiteboard-editor__touch")).toBeVisible();
  await page.getByRole("button", { name: "帮助", exact: true }).tap();
  await expect(page.locator(".qk-board-help dd")).toHaveText(["轻点两次", "长按", "双指滑动", "双指捏合"]);
  await page.locator(".qk-board-help").getByRole("button", { name: "关闭" }).tap();
  await page.getByRole("radio", { name: "文字", exact: true }).tap();
  const canvas = page.locator(".qk-board-canvas"), rect = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const point = (id: number, x: number) => ({ id, x: rect.x + x, y: rect.y + 320 });
  try {
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [point(1, 200), point(2, 400)] });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [point(1, 150), point(2, 450)] });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator(".qk-board-view")).toContainText("150%");
    await expect(page.locator(".qk-board-text")).toHaveCount(0);
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
    await canvas.tap({ position: { x: 300, y: 320 } });
    await expect(page.locator(".qk-board-text")).toBeFocused();
  } finally {
    await client.detach();
  }
});

test("a double tap opens one centered caption without relying on synthesized mouse clicks", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas"), box = (await canvas.boundingBox())!;
  await page.getByRole("radio", { name: "矩形", exact: true }).tap();
  const x = box.x + 360, y = box.y + 320;
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(450);
  await page.touchscreen.tap(x - 38, y + 18);
  await page.touchscreen.tap(x - 36, y + 16);
  const input = page.locator(".qk-board-text");
  await expect(input).toBeFocused({ timeout: 1500 });
  const r = (await input.boundingBox())!;
  expect(Math.abs(r.x + r.width / 2 - x)).toBeLessThan(2);
  expect(Math.abs(r.y + r.height / 2 - y)).toBeLessThan(2);
  await page.keyboard.insertText("触屏");
  await input.press("Escape");
  const items = await page.evaluate(async () => (await window.whiteboardDemo!.getScene()).elements);
  expect(items.map(item => item.type)).toEqual(["rectangle", "text"]);
  expect(items[1]).toMatchObject({ text: "触屏", containerId: items[0]!.id });
});
