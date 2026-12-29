import { expect, test, type Page } from "@playwright/test";

/** @param page - Live fixture. @returns Geometry of the first persisted object. */
async function first(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[0]);
}

/** @param page - Standalone editor. @param x - Local start. @param y - Local start. @param dx - Local displacement. @param dy - Local displacement. @param transfer - Transfer capture to a different overlay before release. */
async function drag(page: Page, x: number, y: number, dx: number, dy: number, transfer = false) {
  const canvas = page.locator(".qk-board-canvas");
  const box = (await canvas.boundingBox())!;
  const left = box.x + x,
    top = box.y + y;
  await page.mouse.move(left, top);
  await page.mouse.down();
  await page.mouse.move(left + dx * 0.6, top + dy * 0.6);
  if (transfer) await canvas.evaluate(node => node.parentElement!.setPointerCapture(1));
  await page.mouse.move(left + dx, top + dy);
  await page.mouse.up();
}

test("a handoff during repeated moves and resizes keeps the final preview in the saved book", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "矩形", exact: true }).click();
  await drag(page, 300, 200, 180, 125);
  let x = 300,
    y = 200,
    width = 180,
    height = 125;
  for (let i = 0; i < 12; i++) {
    const dx = i % 2 ? -32 : 38,
      dy = i % 2 ? -16 : 23;
    await drag(page, x + width, y + height, dx, dy, i % 3 === 0);
    width += dx;
    height += dy;
    expect(await first(page)).toMatchObject({ x, y, width, height });
    await drag(page, x + 24, y + 30, dx, dy, i % 3 === 1);
    x += dx;
    y += dy;
    expect(await first(page)).toMatchObject({ x, y, width, height });
  }
  await page.getByRole("button", { name: "保存到本机" }).click();
  await expect(page.getByText("已保存到本机")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("radio", { name: "矩形", exact: true })).toBeVisible();
  expect(await first(page)).toMatchObject({ x, y, width, height });
});

test("text is continuous, width can be drawn, and direct moves work", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "文字", exact: true }).click();
  const input = page.locator(".qk-board-text");
  await page.mouse.click(280, 260);
  await input.fill("first");
  await page.mouse.click(540, 260);
  await expect(input).toBeFocused({ timeout: 2000 });
  await input.fill("second");
  await drag(page, 260, 360, 240, 80);
  await expect(input).toBeFocused();
  await input.fill("third");
  await input.press("Escape");
  const elements = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect(elements.map(item => item.text)).toEqual(["first", "second", "third"]);
  expect(elements[2]!.width).toBeCloseTo(240);
  const { x, y } = elements[0]!;
  await drag(page, Number(x) + 12, Number(y) + 12, 40, 70);
  expect(await first(page)).toMatchObject({ x: Number(x) + 40, y: Number(y) + 70 });
});

test("a tiny pointer jitter does not paint the default shape and undo rearms drawing", async ({ page }) => {
  await page.goto("/");
  const tool = page.getByRole("radio", { name: "菱形", exact: true });
  await tool.click();
  await page.mouse.move(520, 400);
  await page.mouse.down();
  await page.mouse.move(521, 401);
  await page.locator(".qk-board-canvas").evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
  const count = await page.locator("canvas.qk-board-canvas").evaluate(el => {
    const canvas = el as HTMLCanvasElement,
      data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    return data.some((v, i) => i % 4 === 3 && v > 0);
  });
  await page.mouse.move(580, 446);
  await page.mouse.up();
  expect.soft(count).toBe(false);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(tool).toBeChecked({ timeout: 2000 });
  await drag(page, 250, 230, 80, 45);
  expect(await first(page)).toMatchObject({ type: "diamond", width: 80, height: 45 });
});

test("every grip tracks into an active cross-origin viewport, then returns control to that same frame", async ({ page }) => {
  let visits = 0;
  await page.route("https://example.org/**", route => {
    visits++;
    return route.fulfill({ contentType: "text/html", body: "<button onclick='this.textContent=123'>Ready</button>" });
  });
  await page.goto("/");
  await page.getByRole("radio", { name: "嵌入网页", exact: true }).click();
  await drag(page, 300, 160, 600, 440);
  const address = page.getByRole("textbox", { name: "网页地址" });
  await address.fill("https://example.org/");
  await address.press("Enter");
  const web = page.locator(".qk-board-web");
  await web.getByRole("button", { name: "加载网页" }).click();
  await web.frameLocator("iframe").getByRole("button").click();
  let x = 300,
    y = 160,
    width = 600,
    height = 440;
  for (const grip of ["se", "nw", "w", "e", "n", "s", "ne", "sw"]) {
    const handle = page.locator('[data-handle="' + grip + '"]');
    const rect = (await handle.boundingBox())!;
    const dx = grip.includes("e") ? -46 : grip.includes("w") ? 46 : 0;
    const dy = grip.includes("s") ? -33 : grip.includes("n") ? 33 : 0;
    const start = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    await page.mouse.move(start.x, start.y);
    await page.mouse.down();
    await page.mouse.move(start.x + dx, start.y + dy, { steps: 2 });
    if (dx > 0) x += dx;
    if (dy > 0) y += dy;
    width -= Math.abs(dx);
    height -= Math.abs(dy);
    await expect.poll(async () => Math.round((await web.boundingBox())!.width)).toBe(width);
    await expect.poll(async () => Math.round((await web.boundingBox())!.height)).toBe(height);
    expect(await web.locator("iframe").evaluate(e => getComputedStyle(e).pointerEvents)).toBe("none");
    await page.mouse.up();
    expect(await first(page)).toMatchObject({ x, y, width, height });
    await expect(web.frameLocator("iframe").getByText("123")).toBeVisible();
  }
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  for (let n = 0; n < 6; n++) {
    await button("缩小").click();
    await button("放大").click();
  }
  await page.mouse.click(216, 232);
  await page.mouse.click(550, 466);
  await button("全屏预览").click();
  await expect(web).toHaveAttribute("data-expanded", "");
  await button("退出全屏").click();
  await expect(web.frameLocator("iframe").getByText("123")).toBeVisible();
  expect(visits).toBe(1);
  expect(await first(page)).toMatchObject({ x, y, width, height });
});

test("compact steps, keyboard and direct reorder keep the viewed page and undo in one step", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("新增页面").click();
  await button("新增页面").click();
  await expect(page.locator(".qk-board-reel")).toBeHidden();
  await button("上一页").click();
  await expect(button("页面总览")).toContainText("2 / 3");
  await page.keyboard.press("ArrowLeft");
  await expect(button("上一页")).toBeDisabled();
  await button("下一页").click();
  await button("展开页面").click();
  const before = await page.evaluate(() => window.whiteboardDemo!.getScene());
  const current = await page.evaluate(() => window.whiteboardDemo!.getPage());
  const tiles = page.locator(".qk-board-reel .qk-board-page");
  await tiles.nth(0).dragTo(tiles.nth(2));
  await expect(button("页面总览")).toContainText("1 / 3");
  expect(await page.evaluate(() => window.whiteboardDemo!.getPage())).toEqual(current);
  await button("撤销").click();
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(before);
});

test("editing text can move before blur, while an empty drag leaves no saved object", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "文字", exact: true }).click();
  await page.mouse.click(400, 320);
  const input = page.locator(".qk-board-text");
  await expect(page.locator(".qk-board-text-grip")).toHaveCount(0);
  const grip = page.locator('.qk-board-text-frame [data-side="n"]');
  await expect(grip).toBeVisible({ timeout: 2000 });
  const canvas = (await page.locator(".qk-board-canvas").boundingBox())!;
  const before = (await input.boundingBox())!;
  for (const text of ["", "修改文案"]) {
    if (text) await input.fill(text);
    const box = (await grip.boundingBox())!;
    await drag(page, box.x - canvas.x + box.width / 2, box.y - canvas.y + box.height - 4, 60, 25);
    await expect(input).toBeFocused();
    if (!text) expect(await first(page)).toBeUndefined();
  }
  await input.press("Escape");
  expect(await first(page)).toMatchObject({ text: "修改文案", x: before.x - canvas.x + 120, y: before.y - canvas.y + 50 });
});

test("a taped note follows repeated corner resizes before and after release across manual zoom levels", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await page.getByRole("radio", { name: "便签", exact: true }).click();
  await drag(page, 510, 300, 260, 180);
  const input = page.locator(".qk-board-text");
  await input.fill("随手记");
  const handles = page.locator(".qk-board-handles");
  await expect(handles).toBeVisible({ timeout: 2000 });
  for (let i = 0; i < 12; i++) {
    if (i) await button(i % 3 === 1 ? "放大" : "缩小").click();
    await handles.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    const direction = i % 2 ? "nw" : "se";
    const box = (await handles.boundingBox())!;
    const grip = (await handles.locator('[data-handle="' + direction + '"]').boundingBox())!;
    const x = Math.floor(grip.x + grip.width / 2),
      y = Math.floor(grip.y + grip.height / 2);
    const dx = i % 4 < 2 ? 42 : -38,
      dy = i % 4 < 2 ? 23 : -19;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + dy, { steps: 3 });
    const factor = i % 2 ? -1 : 1;
    await expect.poll(async () => Math.abs((await handles.boundingBox())!.width - box.width - dx * factor)).toBeLessThan(1);
    const preview = (await handles.boundingBox())!;
    expect(Math.abs(preview.height - box.height - dy * factor)).toBeLessThan(1);
    await page.mouse.up();
    await handles.evaluate(() => new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done))));
    expect(await handles.boundingBox()).toEqual(preview);
    const [paper, label, tape] = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
    expect(label!.containerId).toBe(paper!.id);
    expect(tape!.groupIds).toEqual(paper!.groupIds);
  }
});
