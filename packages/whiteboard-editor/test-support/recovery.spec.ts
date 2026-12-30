import { expect, test } from "@playwright/test";
import { drawWhiteboard, exportWhiteboard, selectWhiteboardSetting } from "./helpers";
import { fileURLToPath } from "node:url";

test("passive checkpoints preserve active Chinese input and recover after reload", async ({ page }) => {
  await page.goto("/");
  await drawWhiteboard(page, "仍在输入的中文草稿");
  const input = page.locator("textarea.qk-board-text");
  await expect(input).toBeFocused();
  await expect(page.getByRole("status").filter({ hasText: "草稿已备份到本机" })).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("仍在输入的中文草稿");
  // Reload accepts the native guard, but never presses Save or ends text input.
  page.once("dialog", (dialog) => dialog.accept());
  await page.reload();
  const workspace = page.locator(".qk-whiteboard-editor__workspace");
  const options = page.getByRole("button", { name: "本机草稿", exact: true });
  await expect(page.locator("canvas.qk-board-canvas")).toBeVisible();
  await expect(page.getByRole("button", { name: "恢复草稿" })).toHaveCount(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("menu")).toHaveCount(0);
  const original = await workspace.boundingBox();
  await options.hover();
  await expect(page.getByRole("tooltip")).toHaveText("本机草稿");
  await options.click();
  await expect(page.getByRole("menuitem", { name: /导出草稿/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toBeHidden();
  await expect(options).toBeFocused();
  expect(await workspace.boundingBox()).toEqual(original);
  expect(await page.evaluate(() => localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeNull();
  expect((await exportWhiteboard(page)).elements.some((element) => element.text === "仍在输入的中文草稿")).toBe(true);
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect(page.getByText("已保存到本机", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator("canvas.qk-board-canvas")).toBeVisible();
  await expect(options).toBeHidden();
  await expect.poll(() => workspace.boundingBox()).toEqual(original);
  expect((await exportWhiteboard(page)).elements.some((element) => element.text === "仍在输入的中文草稿")).toBe(true);
});

test("closing a page preserves a checkpoint; explicit discard removes it in dark narrow UI", async ({ page, context }, info) => {
  await page.goto("/");
  await drawWhiteboard(page, "关闭后找回");
  await expect(page.getByRole("status").filter({ hasText: "草稿已备份到本机" })).toBeVisible();
  await page.close();
  const reopened = await context.newPage();
  await reopened.goto("/");
  await expect(reopened.locator("canvas.qk-board-canvas")).toBeVisible();
  await selectWhiteboardSetting(reopened, "深色");
  await reopened.setViewportSize({ width: 390, height: 844 });
  expect(await reopened.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await expect(reopened.getByRole("button", { name: "恢复草稿", exact: true })).toHaveCount(0);
  await reopened.screenshot({ path: info.outputPath("recovery-dark-narrow.png") });
  const workspace = reopened.locator(".qk-whiteboard-editor__workspace");
  const header = reopened.locator(".qk-whiteboard-editor__header");
  for (const width of [390, 320]) {
    await reopened.setViewportSize({ width, height: 844 });
    await expect.poll(() => header.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    expect((await workspace.boundingBox())!.y).toBe((await header.boundingBox())!.height);
  }
  const original = await workspace.boundingBox();
  const actions = reopened.getByRole("button", { name: "文件", exact: true });
  const discard = reopened.getByRole("menuitem", { name: /丢弃草稿/ });
  await actions.click();
  await expect(discard).toBeInViewport({ ratio: 1 });
  await discard.click();
  await expect(reopened.getByRole("dialog").locator("time")).toBeVisible();
  await reopened.getByRole("button", { name: "取消", exact: true }).click();
  await expect(reopened.getByRole("dialog")).toBeHidden();
  expect((await exportWhiteboard(reopened)).elements.some(e => e.text === "关闭后找回")).toBe(true);
  await actions.click();
  await discard.click();
  await reopened.getByRole("button", { name: "确认丢弃", exact: true }).click();
  await expect.poll(() => reopened.evaluate(() => window.whiteboardDemo?.captureDraft()?.elements.length)).toBe(0);
  await expect.poll(() => workspace.boundingBox()).toEqual(original);
  await reopened.reload();
  await expect(reopened.locator("canvas.qk-board-canvas")).toBeVisible();
  await actions.click();
  await expect(discard).toHaveCount(0);
  await reopened.keyboard.press("Escape");
  expect((await exportWhiteboard(reopened)).elements).toEqual([]);
});

test("a newer canonical board offers stale source export without allowing overwrite", async ({ page }) => {
  await page.goto("/");
  await drawWhiteboard(page, "旧版本草稿");
  await expect(page.getByRole("status").filter({ hasText: "草稿已备份到本机" })).toBeVisible();
  await page.evaluate(() => {
    localStorage.setItem(
      "quirekit-whiteboard-demo:v1",
      JSON.stringify({
        type: "quirekit-whiteboard",
        version: 1,
        id: "standalone-whiteboard",
        revision: 3,
        title: "另一个版本",
        scene: { type: "excalidraw", version: 2, source: "quirekit", elements: [], appState: {}, files: {} },
        preview: null
      })
    );
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page.reload();
  const options = page.getByRole("button", { name: "本机草稿" });
  await options.click();
  await expect(page.getByText("正文已变化，已保留旧草稿", { exact: true })).toBeVisible();
  await expect(page.getByRole("menuitem", { name: "恢复草稿", exact: true })).toHaveCount(0);
  const download = page.waitForEvent("download");
  await page.getByRole("menuitem", { name: /导出草稿/ }).click();
  expect((await download).suggestedFilename()).toBe("白板恢复草稿.excalidraw");
  await options.click();
  await page.getByRole("menuitem", { name: "丢弃草稿", exact: true }).click();
  await page.getByRole("button", { name: "确认丢弃", exact: true }).click();
  expect((await exportWhiteboard(page)).elements).toEqual([]);
});

test("browser storage arbitrates simultaneous writes and preserves a newer token on stale delete", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async (url) => {
    const { createWhiteboardDraftStore } = await import(/* @vite-ignore */ url);
    const a = createWhiteboardDraftStore(indexedDB),
      b = createWhiteboardDraftStore(indexedDB);
    const base = {
      version: 1,
      updatedAt: 1,
      base: "a".repeat(64),
      scene: { type: "excalidraw", version: 2, source: "quirekit", elements: [], appState: {}, files: {} }
    };
    const wins = await Promise.all([
      a.save("race", null, { ...base, token: "a" }),
      b.save("race", null, { ...base, token: "b" })
    ]);
    const first = await a.load("race");
    await b.save("race", first.token, { ...base, token: "newer" });
    const removed = await a.remove("race", first.token),
      latest = await b.load("race");
    return { wins, removed, token: latest.token };
  }, `/@fs${fileURLToPath(new URL("../src/draft/browser.ts", import.meta.url))}`);
  expect(result.wins.filter(Boolean)).toHaveLength(1);
  expect(result.removed).toBe(false);
  expect(result.token).toBe("newer");
});

test.describe("personal phone workspace", () => {
  test.use({ hasTouch: true, isMobile: true });
  for (const width of [320, 390]) test(`page, camera and undo survive a save at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await page.goto("/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    const canvas = page.locator(".qk-board-canvas");
    const overview = button("页面总览");
    const zoom = button("缩放选项");
    await overview.tap();
    await button("新增页面").tap();
    await zoom.tap();
    await button("放大").tap();
    await button("全部绘图工具").tap();
    await page.locator(".qk-board-palette").getByRole("button", { name: "文字", exact: true }).tap();
    await canvas.tap({ position: { x: 55, y: 160 } });
    const field = page.locator("textarea.qk-board-text");
    await field.fill("第三季度预算评审");
    await expect(page.locator(".qk-whiteboard-editor__backup")).toContainText("草稿已备份");
    const sample = () => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements.at(-1)?.text);
    const verify = async () => {
      await expect(overview).toContainText("2 / 2");
      await expect(zoom).toHaveText("125%");
      expect(await sample()).toBe("第三季度预算评审");
    };
    page.once("dialog", dialog => dialog.accept());
    await page.reload();
    await verify();
    await button("全部绘图工具").tap();
    await page.locator(".qk-board-palette").getByRole("button", { name: "矩形", exact: true }).tap();
    await canvas.tap({ position: { x: 145, y: 270 } });
    await expect(button("撤销")).toBeEnabled();
    const save = button("保存到本机");
    await save.tap();
    await expect(save).toHaveAttribute("data-saved", "true");
    await button("撤销").tap();
    await verify();
    await expect(save).not.toHaveAttribute("data-saved", "true");
    await save.tap();
    await expect(save).toHaveAttribute("data-saved", "true");
    await page.reload();
    await verify();
    await expect(page.locator(".qk-whiteboard-editor__backup")).toHaveCount(0);
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("quirekit-whiteboard-demo:v1")!).scene)).not.toHaveProperty("view");
  });
});

test("a LAN browser without SubtleCrypto can reopen a timed pen draft", async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, "subtle", { value: undefined }));
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  await page.locator(".qk-board-canvas").click({ position: { x: 330, y: 300 } });
  await expect(page.getByRole("status").filter({ hasText: "草稿已备份到本机" })).toBeVisible();
  const source = await page.evaluate(() => window.whiteboardDemo!.getScene());
  expect(source.elements[0]?.customData).toMatchObject({ quirekitTiming: { offsetsMs: [0] } });
  page.once("dialog", dialog => dialog.accept());
  await page.reload();
  await expect(page.getByRole("button", { name: "本机草稿", exact: true })).toBeVisible();
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(source);
});
