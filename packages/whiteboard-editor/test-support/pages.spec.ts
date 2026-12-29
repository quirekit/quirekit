import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import type { WhiteboardEditor } from "../src/board/types";

declare global {
  /** Browser fixture published once the standalone editor mounts. */
  interface Window {
    /** Current standalone mount. */
    whiteboardDemo?: WhiteboardEditor;
  }
}

/** @param page - Standalone mount. @returns Editable source only. */
async function source(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.getScene());
}

test("pages preserve titles, independent edits, viewport, draft, download and undo", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const command = (name: string) => page.getByRole("menuitem", { name, exact: true });
  await button("页面选项").click();
  await expect(command("删除页面")).toBeDisabled();
  await page.keyboard.press("Escape");
  await button("放大").click();
  await button("新增页面").click();
  await expect(button("重置缩放")).toHaveText("100%");
  await button("页面选项").click();
  await command("重命名").click();
  await page.getByLabel("页面名称").fill("周末");
  await button("保存").click();
  await button("素材库").click();
  await expect(page.locator(".qk-board-tile")).toHaveCount(60);
  await button("创作模板").click();
  await page.getByPlaceholder("搜索素材").fill("短视频");
  await button("插入短视频分镜").click();
  await button("上一页").click();
  await expect(button("重置缩放")).toHaveText("125%");
  const before = await source(page);
  expect(before.elements).toEqual([]);
  expect(before.quirekitPages!.rest[0]!.scene.elements.some(el => el.text === "开场")).toBe(true);
  await button("页面总览").click();
  await page.getByPlaceholder("搜索页名或页内文字").fill("开场");
  const panel = page.locator(".qk-board-overview");
  await expect(panel.locator(".qk-board-page:visible")).toHaveCount(1);
  await panel.getByRole("button", { name: "周末" }).click();
  await button("页面选项").click();
  const single = page.waitForEvent("download");
  await command("导出本页").click();
  const file = await single;
  expect(file.suggestedFilename()).toBe("周末.excalidraw");
  expect(JSON.parse(await readFile((await file.path())!, "utf8"))).toEqual(before.quirekitPages!.rest[0]!.scene);
  const whole = page.waitForEvent("download");
  await button("下载源文件").click();
  const book = await whole;
  expect(book.suggestedFilename()).toBe("灵感白板.qboard");
  expect(JSON.parse(await readFile((await book.path())!, "utf8"))).toEqual(before);
  const png = page.waitForEvent("download");
  await button("导出 PNG 图片").click();
  const exported = await readFile((await (await png).path())!);
  const snapshot = await page.evaluate(async () => [
    (await window.whiteboardDemo!.snapshotPage()).preview.dataUrl,
    (await window.whiteboardDemo!.snapshot()).preview.dataUrl
  ]);
  expect("data:image/png;base64," + exported.toString("base64")).toBe(snapshot[0]);
  expect(snapshot[0]).not.toBe(snapshot[1]);
  await button("页面选项").click();
  await command("复制页面").click();
  await button("展开页面").click();
  await button("周末 副本").press("Alt+ArrowLeft");
  await button("收起页面").click();
  expect((await source(page)).quirekitPages?.rest.map(p => p.title)).toEqual(["周末 副本", "周末"]);
  await button("页面选项").click();
  await command("删除页面").click();
  await page.getByRole("dialog", { name: "删除页面" }).getByRole("button", { name: "删除", exact: true }).click();
  await button("撤销").click();
  await button("撤销").click();
  await button("撤销").click();
  expect(await source(page)).toEqual(before);
  await expect(page.getByRole("status").filter({ hasText: "草稿已备份到本机" })).toBeVisible({ timeout: 10000 });
  page.once("dialog", dialog => dialog.accept());
  await page.reload();
  await expect(button("恢复草稿")).toHaveCount(0);
  await button("展开页面").click();
  await expect(button("周末")).toBeVisible();
  expect(await source(page)).toEqual(before);
});

test("laser remains transient and eraser previews a fast crossing, cancels or commits once", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "激光笔" }).click();
  const canvas = page.locator(".qk-board-canvas"),
    trail = page.locator(".qk-board-trail");
  const { x, y } = (await canvas.boundingBox())!;
  const before = await page.evaluate(() => window.whiteboardDemo!.snapshot());
  await page.mouse.move(x + 300, y + 300);
  await page.mouse.down();
  await page.mouse.move(x + 490, y + 300, { steps: 4 });
  await expect
    .poll(() => trail.evaluate(c => (c as HTMLCanvasElement).getContext("2d")!.getImageData(490, 300, 1, 1).data[3]))
    .toBeGreaterThan(180);
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshot())).toEqual(before);
  await page.mouse.up();
  await expect(trail).toBeHidden();
  await expect(page.getByRole("button", { name: "撤销" })).toBeDisabled();
  await page.keyboard.press("p");
  for (const dx of [350, 500]) {
    await page.mouse.move(x + dx, y + 200);
    await page.mouse.down();
    await page.mouse.move(x + dx, y + 400);
    await page.mouse.up();
  }
  const drawing = await source(page);
  expect(drawing.elements.length).toBe(2);
  for (const cancel of [true, false]) {
    await page.keyboard.press("e");
    await page.mouse.move(x + 210, y + 300);
    await page.mouse.down();
    await page.mouse.move(x + 690, y + 300);
    await expect
      .poll(() => canvas.evaluate(c => (c as HTMLCanvasElement).getContext("2d")!.getImageData(350, 300, 1, 1).data[3]))
      .toBeLessThan(100);
    if (cancel) await page.keyboard.press("Escape");
    await page.mouse.up();
    expect((await source(page)).elements.length).toBe(cancel ? 2 : 0);
  }
  await page.keyboard.press("ControlOrMeta+z");
  expect(await source(page)).toEqual(drawing);
});

test("stale page approval cannot write across navigation, edits or permission changes", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "新增页面" }).click();
  const original = await page.evaluate(() => window.whiteboardDemo!.getPage());
  /** @returns Whether the editor accepted this exact proposal. */
  const apply = () => page.evaluate(raw => {
    const snapshot = JSON.parse(raw) as ReturnType<WhiteboardEditor["getPage"]>;
    return window.whiteboardDemo!.applyPage(snapshot,{...snapshot.scene,source:"candidate"});
  },JSON.stringify(original));
  await page.getByRole("button", { name: "上一页" }).click();
  expect(await apply()).toBe(false);
  await page.getByRole("button", { name: "下一页" }).click();
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  expect(await apply()).toBe(false);
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(false));
  expect(await apply()).toBe(true);
  expect(await apply()).toBe(false);
  const content = await source(page);
  expect(content.source).not.toBe("candidate");
  expect(content.quirekitPages!.rest[0]!.scene.source).toBe("candidate");
  await page.getByRole("button", { name: "撤销" }).click();
  expect(await page.evaluate(() => window.whiteboardDemo!.getPage())).toEqual(original);
});
