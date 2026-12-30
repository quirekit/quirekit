import { toggleMindPreviewTheme } from "./preferences/testing";
import { expect, test } from "@playwright/test";
import { chooseExport } from "./toolbar-actions";

test("shared toolbar edits, undoes and saves canonical source for reopening", async ({ page }) => {
  const failures: string[] = []; page.on("pageerror", error => failures.push(error.message));
  await page.goto("/");
  const nodes = page.locator(".qk-mind-editor__surface .smm-node");
  await expect(nodes).toHaveCount(14);
  await expect(page).toHaveTitle("Quire Mind");
  await expect(page.getByRole("heading", { name: "Quire Mind", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "新增子主题", exact: true }).click();
  await expect(nodes).toHaveCount(15);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(nodes).toHaveCount(14);
  await page.getByRole("button", { name: "重做", exact: true }).click();
  await expect(nodes).toHaveCount(15);
  await nodes.filter({ hasText: "确定三个优先目标" }).dblclick();
  const input = page.locator('[contenteditable="true"]:not([data-qk-mind-typing])');
  await input.fill("完成本周三个目标");
  await input.press("Enter");
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect(page.getByRole("button", { name: "已保存到本机", exact: true })).toBeVisible();
  await page.reload();
  await expect(nodes).toHaveCount(15);
  await expect(nodes.filter({ hasText: "完成本周三个目标" })).toBeVisible();
  expect(failures).toEqual([]);
});

test("new topics immediately accept typing and undo their text after a live relayout", async ({ page }) => {
  await page.goto("/");
  const topics = page.locator(".smm-node"), input = page.locator(".smm-node-edit-wrap:not([data-qk-mind-typing])");
  const toolbar = page.getByRole("toolbar", { name: "思维导图工具栏", exact: true });
  await expect(topics).toHaveCount(14);
  await toolbar.getByRole("button", { name: "新增子主题", exact: true }).click();
  await expect(input).toBeFocused({ timeout: 3000 });
  await page.keyboard.insertText("可直接输入");
  await expect(input).toHaveText("可直接输入");
  await page.keyboard.press("Enter");
  await page.keyboard.press("Enter");
  await expect(page.locator(".smm-node-edit-wrap:not([data-qk-mind-typing])")).toBeFocused();
  const placeholder = await input.textContent();
  await page.keyboard.insertText("稍后撤销的主题");
  await expect(input).toHaveText("稍后撤销的主题");
  await expect(topics.filter({ hasText: /^稍后撤销的主题$/ })).toHaveCount(1);
  await toolbar.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(input).toBeHidden();
  await expect(topics.filter({ hasText: /^稍后撤销的主题$/ })).toHaveCount(0);
  await expect(topics.filter({ hasText: placeholder! })).toHaveCount(1);
  await expect(topics.filter({ hasText: /^可直接输入$/ })).toHaveCount(1);
  await expect(topics).toHaveCount(16);
  await toolbar.getByRole("button", { name: "重做", exact: true }).click();
  await expect(topics.filter({ hasText: /^稍后撤销的主题$/ })).toHaveCount(1);
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  await expect(input).toBeFocused();
  await expect(input).toHaveText(placeholder!);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
});

test("a collapsed parent offers quick add and Tab continues editing a new child", async ({ page }, info) => {
  await page.goto("/");
  const topics = page.locator(".smm-node"), input = page.locator(".smm-node-edit-wrap:not([data-qk-mind-typing])");
  const parent = topics.filter({ hasText: /^本周计划$/ }), canvas = page.locator("[data-quirekit-mind-map]");
  await expect(topics).toHaveCount(14);
  await canvas.focus(); await page.keyboard.press("Escape");
  await parent.click();
  await page.keyboard.press("/");
  await expect(topics.filter({ hasText: /^确定三个优先目标$/ })).toHaveCount(0);
  const child = page.getByRole("button", { name: "新增子主题（Tab）", exact: true });
  await expect(child).toBeVisible({ timeout: 3000 });
  await page.screenshot({ path: info.outputPath("add-to-collapsed-topic.png") });
  await child.click();
  await expect(input).toBeFocused();
  await expect(topics.filter({ hasText: /^确定三个优先目标$/ })).toBeVisible();
  await page.keyboard.insertText("新建的子主题");
  await page.keyboard.press("Tab");
  await expect(input).toBeFocused();
  await expect(input).toHaveText("子主题");
  await page.keyboard.insertText("继续添加的下级主题");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect(page.getByRole("button", { name: "已保存到本机", exact: true })).toBeVisible();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("quirekit-mind-editor-preview-v1")!));
  expect(saved.root.children[0].children.at(-1)).toMatchObject({ text: "新建的子主题", children: [{ text: "继续添加的下级主题" }] });
});

test("viewport resizes, pans with the scroll distance, zooms and returns to content without host scroll", async ({ page }, info) => {
  await page.goto("/");
  const surface = page.locator("[data-quirekit-mind-map]");
  const root = page.locator(".smm-node").filter({ hasText: /^时间管理$/ });
  await expect(root).toBeVisible();
  const before = (await root.boundingBox())!;
  await surface.hover(); await page.mouse.wheel(0, 20);
  await expect.poll(async () => (await root.boundingBox())!.y).not.toBe(before.y);
  // Two-finger scrolling moves the canvas one to one, like design tools.
  expect(Math.abs(Math.abs((await root.boundingBox())!.y - before.y) - 20)).toBeLessThanOrEqual(1);
  const area = (await surface.boundingBox())!;
  const start = (await root.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
  await page.mouse.down();
  // The first drag removes the selection outline; measure the actual text geometry.
  const rootText = root.locator("text").first();
  const dragStart = (await rootText.boundingBox())!;
  await page.mouse.move(start.x + start.width / 2 + 120, start.y + start.height / 2 + 50, { steps: 6 });
  await page.mouse.up();
  expect((await rootText.boundingBox())!.x - dragStart.x).toBeCloseTo(120, 0);
  await page.getByRole("button", { name: "画布居中", exact: true }).click();
  await page.getByRole("button", { name: "放大", exact: true }).click();
  expect((await root.boundingBox())!.width).toBeGreaterThan(before.width);
  await page.getByRole("button", { name: "适应画布", exact: true }).click();
  await page.setViewportSize({ width: 740, height: 600 });
  await expect.poll(() => surface.evaluate(element => Math.abs(element.clientWidth - element.querySelector("svg")!.getBoundingClientRect().width))).toBeLessThan(1);
  await page.getByRole("button", { name: "适应画布", exact: true }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(740);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  const canvas = (await surface.boundingBox())!;
  const fitted = (await root.boundingBox())!;
  expect(fitted.x).toBeGreaterThan(canvas.x);
  expect(fitted.x + fitted.width).toBeLessThan(canvas.x + canvas.width);
  const fitButton = (await page.getByRole("button", { name: "适应画布", exact: true }).boundingBox())!;
  expect(fitButton.x + fitButton.width).toBeLessThanOrEqual(740);
  await page.screenshot({ path: info.outputPath("narrow.png") });
});

test("native text stays single and toolbar is unavailable during IME composition", async ({ page }, info) => {
  await page.goto("/");
  await page.locator(".smm-node").filter({ hasText: /^时间管理$/ }).dblclick();
  const input = page.locator('[contenteditable="true"]:not([data-qk-mind-typing])');
  await expect(input).toHaveCSS("box-shadow", "none");
  await expect(input).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await input.dispatchEvent("compositionstart", { data: "" });
  await input.evaluate(element => {
    element.textContent = "中文计划";
    element.dispatchEvent(new CompositionEvent("compositionupdate", { data: "中文计划", bubbles: true }));
    element.dispatchEvent(new InputEvent("input", { data: "中文计划", inputType: "insertCompositionText", isComposing: true, bubbles: true }));
  });
  // Observe the live projection during composition, including the delayed layout.
  await expect.poll(() => page.locator(".smm-node").allTextContents()).toContain("中文计划");
  // Synthetic composition does not activate the OS IME. Dispatch its confirmation
  // key without Chromium's ordinary Enter default, which would insert a newline.
  await input.dispatchEvent("keydown", { key: "Enter", code: "Enter", keyCode: 229, isComposing: true });
  await expect(input).toBeVisible();
  await expect(page.getByRole("button", { name: "新增子主题", exact: true })).toBeDisabled();
  await expect(input).toHaveText("中文计划");
  await page.screenshot({ path: info.outputPath("inline-ime.png") });
  await input.evaluate(element => element.dispatchEvent(new CompositionEvent("compositionend", { data: "中文计划", bubbles: true })));
  await expect(page.getByRole("button", { name: "新增子主题", exact: true })).toBeEnabled();
  await input.press("Enter");
  await expect(page.locator(".smm-node").filter({ hasText: /^中文计划$/ })).toHaveCount(1);
  await expect(page.locator(".qk-mind-editor__document-title")).toHaveText("中文计划");
  await expect(page.locator(".smm-node")).toHaveCount(14);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(page.locator(".smm-node").filter({ hasText: /^时间管理$/ })).toHaveCount(1);
  await expect(page.locator(".qk-mind-editor__document-title")).toHaveText("时间管理");
  await expect(page.getByRole("button", { name: "外观" }).locator("svg")).toBeVisible();
});

test("uses theme blue and exports source and SVG across light/dark themes", async ({ page }, info) => {
  const failures: string[] = []; page.on("pageerror", error => failures.push(error.message));
  await page.goto("/");
  await expect(page.locator(".smm-node")).toHaveCount(14);
  await page.screenshot({ path: info.outputPath("light.png") });
  await toggleMindPreviewTheme(page);
  await expect.poll(() => page.locator(".qk-mind-editor").evaluate(element => getComputedStyle(element).backgroundColor)).not.toBe("rgb(255, 255, 255)");
  await expect(page.locator(".smm-node")).toHaveCount(14);
  await page.screenshot({ path: info.outputPath("dark.png") });
  const download = page.waitForEvent("download");
  await chooseExport(page, "QMind 源文件");
  const sourceDownload = await download;
  expect(sourceDownload.suggestedFilename()).toBe("时间管理.qmind");
  const sourcePath = await sourceDownload.path();
  const { readFile } = await import("node:fs/promises");
  const source = JSON.parse(await readFile(sourcePath!, "utf8"));
  expect(source.format).toBe("qmind");
  expect(source.mindMap.root.text).toBe("时间管理");
  expect(source.version).toBe(1);
  const svgDownload = page.waitForEvent("download");
  await chooseExport(page, "矢量图");
  const svgPath = await (await svgDownload).path();
  expect(await readFile(svgPath!, "utf8")).toContain("时间管理");
  expect(failures).toEqual([]);
});
