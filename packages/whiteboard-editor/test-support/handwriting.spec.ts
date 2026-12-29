import { expect, test, type Page } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 1024, height: 768 }, deviceScaleFactor: 2 });

test("switching brushes leaves no native tap overlay over the next stroke", async ({ page, browserName }) => {
  await page.goto("/");
  const pen = page.getByRole("radio", { name: "画笔", exact: true });
  await pen.tap();
  const brush = page.locator(".qk-board-brush [role=combobox]");
  const width = page.locator(".qk-board-size [role=combobox]");
  for (const name of ["铅笔", "软笔"]) {
    await brush.tap();
    const option = page.getByRole("option", { name, exact: true });
    await expect(option).toBeVisible();
    // Read the portalled row before closing. A screenshot after dismissal misses the native layer.
    if (browserName !== "firefox") {
      for (const target of [option, brush, width, pen]) {
        await expect(target).toHaveCSS("-webkit-tap-highlight-color", "rgba(0, 0, 0, 0)");
      }
    }
    await option.tap();
    await expect(option).toBeHidden();
    await expect(brush).toContainText(name);
    await expect(pen).toHaveAttribute("aria-checked", "true");
  }
  await page.locator(".qk-board-canvas").tap({ position: { x: 500, y: 150 } });
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements)).toMatchObject([
    { type: "freedraw", customData: { quirekitBrush: "brush" } }
  ]);
});

/** @param page - Tablet preview. @returns Live paper and the status shown after a first mark. */
async function prepare(page: Page) {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  const canvas = page.locator(".qk-board-canvas");
  await canvas.tap({ position: { x: 200, y: 210 } });
  const status = page.locator(".qk-whiteboard-editor__backup");
  await expect(status).toContainText(/已备份|未保存/);
  return { canvas, status };
}

test("tablet backup, title and page controls cannot start native text selection", async ({ page }) => {
  const { status } = await prepare(page);
  await status.dblclick();
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
  // WebKit exposes the prefixed property. Firefox resolves user-select:auto at
  // use time, so check selection on the child and the policy at its owning surface.
  for (const target of [page.locator(".qk-whiteboard-editor"), page.locator(".qk-board")]) {
    expect(await target.evaluate(el => getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect)).toBe("none");
  }
  await page.locator("header h1").dblclick();
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
  const footer = (await status.boundingBox())!;
  const controls = (await page.locator(".qk-board-summary").boundingBox())!;
  await page.mouse.move(footer.x + 10, footer.y + 6);
  await page.mouse.down();
  await page.mouse.move(controls.x + 20, controls.y + 5, { steps: 4 });
  await page.mouse.up();
  expect(await page.evaluate(() => String(getSelection()))).toBe("");
  await page.getByRole("radio", { name: "文字", exact: true }).tap();
  await page.locator(".qk-board-canvas").tap({ position: { x: 365, y: 240 } });
  const text = page.locator(".qk-board-text");
  await expect(text).toBeFocused();
  expect(await text.evaluate(el => getComputedStyle(el).userSelect || getComputedStyle(el).webkitUserSelect)).toBe("text");
  await page.keyboard.insertText("手写测试");
  await text.press("Shift+ArrowLeft");
  await page.keyboard.insertText("稿");
  await expect(text).toHaveValue("手写测稿");
});

test("rapid pen-only strokes of 试 stay distinct after backup without a double-tap selection", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Pressure-bearing pen input requires CDP");
  const { canvas } = await prepare(page);
  const box = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  try {
    // The second pen-down follows the dot immediately, without any intervening finger contact.
    const strokes = [
      [[305, 301], [308, 304]],
      [[302, 311], [309, 311], [309, 327], [315, 321]],
      [[317, 310], [341, 307]]
    ] as const;
    for (const [i, points] of strokes.entries()) {
      for (let j = 0; j <= points.length; j++) {
        const [x, y] = points[Math.min(j, points.length - 1)]!;
        const end = j === points.length;
        await client.send("Input.dispatchMouseEvent", {
          type: end ? "mouseReleased" : j === 0 ? "mousePressed" : "mouseMoved",
          x: box.x + x, y: box.y + y, pointerType: "pen", button: "left", buttons: end ? 0 : 1,
          force: end ? 0 : 0.4 + j * 0.1, clickCount: i + 1
        });
      }
    }
    const elements = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
    expect(elements).toHaveLength(4);
    expect(elements[2]).toMatchObject({
      type: "freedraw", simulatePressure: false, points: [[0, 0], [7, 0], [7, 16], [13, 10]]
    });
    // Verify ink in the middle of the vertical segment, away from the other strokes.
    await expect.poll(() => canvas.evaluate(el => {
      const paper = el as HTMLCanvasElement;
      const scale = paper.width / paper.clientWidth;
      const pixels = paper.getContext("2d")!.getImageData(309 * scale - 2, 319 * scale - 2, 5, 5).data;
      return pixels.some((alpha, i) => i % 4 === 3 && alpha > 0 && pixels[i - 1]! < 180);
    })).toBe(true);
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
    await expect(page.locator(".qk-board")).toHaveAttribute("data-tool", "freedraw");
    await expect(page.locator(".qk-board-text")).toHaveCount(0);
    await page.getByRole("button", { name: "撤销", exact: true }).tap();
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements)).toEqual(elements.slice(0, 3));
  } finally {
    await client.detach();
  }
});

test("touch on the backup status before pen down cannot select text or take over the stroke", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Concurrent touch and pen input requires CDP");
  const { canvas, status } = await prepare(page);
  const paper = (await canvas.boundingBox())!;
  const footer = (await status.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const pen = (type: "mousePressed" | "mouseMoved" | "mouseReleased", x: number) => client.send("Input.dispatchMouseEvent", {
    type, x: paper.x + x, y: paper.y + 270, pointerType: "pen", button: "left",
    buttons: type === "mouseReleased" ? 0 : 1, force: type === "mouseReleased" ? 0 : 0.6
  });
  try {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchStart", touchPoints: [{ x: footer.x + 15, y: footer.y + footer.height / 2 }]
    });
    await pen("mousePressed", 320);
    await pen("mouseMoved", 330);
    await client.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
    await pen("mouseMoved", 340);
    await pen("mouseReleased", 340);
    const elements = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
    expect(elements).toHaveLength(2);
    expect(elements[1]).toMatchObject({ type: "freedraw", points: [[0, 0], [10, 0], [20, 0]] });
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
  } finally {
    await client.detach();
  }
});

test("repeated short strokes guard the paper without disabling text-tool taps", async ({ page }) => {
  const { canvas } = await prepare(page);
  const box = (await canvas.boundingBox())!;
  const claimed = () => canvas.evaluate(el => ["touchstart", "selectstart", "dblclick"].map(type =>
    !el.dispatchEvent(new Event(type, { bubbles: true, cancelable: true }))));
  expect(await claimed()).toEqual([true, true, true]);
  for (let i = 0; i < 5; i++) {
    const x = box.x + 270 + 52 * i, y = box.y + 340;
    await page.mouse.click(x + 3, y);
    await page.mouse.move(x, y + 8);
    await page.mouse.down({ clickCount: 2 });
    await page.mouse.move(x + 7, y + 8);
    await page.mouse.move(x + 7, y + 24);
    await page.mouse.move(x + 13, y + 18);
    await page.mouse.up({ clickCount: 2 });
    expect(await page.evaluate(() => String(getSelection()))).toBe("");
  }
  const elements = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect(elements).toHaveLength(11);
  expect(elements.every(item => item.type === "freedraw")).toBe(true);
  await page.getByRole("radio", { name: "文字", exact: true }).tap();
  expect((await claimed())[0]).toBe(false);
  await canvas.tap({ position: { x: 290, y: 410 } });
  await expect(page.locator(".qk-board-text")).toBeFocused();
});

test("brush bar stays visible at the same position during and between strokes", async ({ page }) => {
  const { canvas } = await prepare(page);
  const brush = page.locator(".qk-board-style .qk-board-brush [role=combobox]");
  const box = (await canvas.boundingBox())!;
  const trigger = await brush.elementHandle();
  if (!trigger) throw new Error("Missing brush selector before pen down");
  const frame = () => trigger.evaluate(el => new Promise(resolve => requestAnimationFrame(() => {
    const rect = el.getBoundingClientRect();
    resolve([el.isConnected, getComputedStyle(el).visibility, rect.x, rect.y, rect.width, rect.height]);
  })));
  const before = await frame();
  expect(before).toMatchObject([true, "visible", expect.any(Number), expect.any(Number), expect.any(Number), expect.any(Number)]);
  for (const i of [0, 1, 2]) {
    await page.mouse.move(box.x + 240, box.y + 250 + i * 14);
    await page.mouse.down();
    expect(await frame()).toEqual(before);
    await page.mouse.move(box.x + 255, box.y + 252 + i * 14);
    expect(await frame()).toEqual(before);
    await page.mouse.up();
    expect(await frame()).toEqual(before);
  }
  await trigger.dispose();
});

test("pen priority survives pen-up, tilt and pressure survive a held stroke and finger input is reversible", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Pen dispatch uses CDP.");
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  const canvas = page.locator(".qk-board-canvas");
  const rect = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  const shapes = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  const touch = async () => {
    const y = rect.y + 460;
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: rect.x + 270, y }] });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: rect.x + 350, y }] });
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  try {
    for (const [i, x] of [200, 270, 340, 340].entries()) {
      if (i === 3) await page.waitForTimeout(670);
      await client.send("Input.dispatchMouseEvent", {
        type: i === 3 ? "mouseReleased" : i ? "mouseMoved" : "mousePressed",
        pointerType: "pen", button: "left", buttons: i === 3 ? 0 : 1, force: i === 3 ? 0 : 0.5, tiltX: 45,
        x: x + rect.x, y: rect.y + (i === 1 ? 355 : 320)
      });
    }
    await touch();
    const marks = await shapes();
    expect(marks).toHaveLength(1);
    expect(marks[0]!.points).toHaveLength(2);
    expect(marks[0]!.customData).toMatchObject({ quirekitTilt: [0.5, 0.5] });
    await page.getByRole("button", { name: "画笔设置" }).tap();
    await page.locator('[data-property=penOnly]').getByText("关", { exact: true }).tap();
    await page.keyboard.press("Escape");
    await touch();
    expect(await shapes()).toHaveLength(2);
  } finally { await client.detach(); }
});

test("partial erasing splits one line, preserves other objects and undoes once", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  const rect = (await page.locator(".qk-board-canvas").boundingBox())!;
  const shapes = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  await page.mouse.move(rect.x + 230, rect.y + 300);
  await page.mouse.down();
  await page.mouse.move(rect.x + 590, rect.y + 300);
  await page.mouse.up();
  const before = await shapes();
  await page.getByRole("radio", { name: "橡皮擦", exact: true }).click();
  await page.getByRole("combobox", { name: "擦除方式" }).click();
  await page.getByRole("option", { name: "像素橡皮擦" }).click();
  await page.mouse.move(rect.x + 410, rect.y + 210);
  await page.mouse.down();
  await page.mouse.move(rect.x + 410, rect.y + 410);
  await page.mouse.up();
  expect(await shapes()).toHaveLength(2);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect(await shapes()).toEqual(before);
});

test("seven additional brushes, custom pressure and quick brush survive reopen", async ({ page }) => {
  await page.goto("/");
  const pen = page.getByRole("radio", { name: "画笔", exact: true });
  await pen.tap();
  const picker = page.locator(".qk-board-brush [role=combobox]");
  const rect = (await page.locator(".qk-board-canvas").boundingBox())!;
  for (const [i, name] of ["钢笔", "毛笔", "粉笔", "蜡笔", "干刷", "排刷", "喷枪"].entries()) {
    await picker.tap();
    await page.getByRole("option", { name, exact: true }).tap();
    await page.mouse.move(rect.x + 200, rect.y + 160 + 45 * i);
    await page.mouse.down();
    await page.mouse.move(rect.x + 620, rect.y + 178 + 45 * i, { steps: 12 });
    await page.mouse.up();
  }
  await page.getByRole("button", { name: "画笔设置" }).tap();
  await page.getByRole("slider", { name: "压感" }).press("ArrowRight");
  await page.getByRole("button", { name: /添加到常用笔/ }).tap();
  await expect(page.getByText(/移出常用笔/)).toBeVisible();
  await page.keyboard.press("Escape");
  const before = await page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).preview.dataUrl);
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect.poll(() => page.evaluate(() => !!localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeTruthy();
  await page.reload();
  await pen.tap();
  expect(await page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).preview.dataUrl)).toBe(before);
  await picker.tap();
  await page.getByRole("option", { name: "喷枪 · 24", exact: true }).tap();
  await expect(picker).toContainText("喷枪");
  await page.getByRole("button", { name: "画笔设置" }).tap();
  await expect(page.getByRole("slider", { name: "压感" })).toHaveAttribute("aria-valuenow", "51");
});

test("tablet pen controls leave the page strip and undo controls reachable", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  for (const width of [821, 681, 980, 1024]) {
    await page.setViewportSize({ width, height: 912 });
    const bar = page.locator(".qk-board-style");
    await expect(bar).toBeVisible();
    // The compact host moves history and the file menu into its header.
    const undo = page.getByRole("button", { name: "撤销", exact: true });
    await expect(undo).toBeVisible();
    const style = (await bar.boundingBox())!;
    const neighbors = {
      pages: page.locator(".qk-board-pages"),
      menu: page.locator(".qk-board-more:visible, .qk-whiteboard-editor__menu:visible").first(),
      undo,
      tools: page.locator(".qk-board-tools"),
      zoom: page.locator(".qk-board-view")
    };
    for (const [name, neighbor] of Object.entries(neighbors)) {
      await expect(neighbor).toBeVisible();
      const box = (await neighbor.boundingBox())!;
      const x = Math.min(style.x + style.width, box.x + box.width) - Math.max(style.x, box.x);
      const y = Math.min(style.y + style.height, box.y + box.height) - Math.max(style.y, box.y);
      expect(Math.min(x, y), width + " " + name).toBeLessThanOrEqual(0);
    }
  }
});
