import { test, expect, type Page } from "@playwright/test";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import type { WhiteboardElement } from "@quirekit/whiteboard";
import { appointment } from "./vision/handwriting";

test.skip(!existsSync(new URL("../../whiteboard-notes/src/standalone.ts", import.meta.url)), "Optional notes extension absent");
const host = process.env.QK_WHITEBOARD_VISION_HOST;
const modelPath = fileURLToPath(new URL("../../whiteboard/src/index.ts", import.meta.url));

/** @param page - Real single-page editor. @param input - Deterministic sampled ink. @returns Saved object count. */
async function write(page: Page, input: WhiteboardElement[]) {
  return page.evaluate(
    async ({ raw, modelPath }) => {
      const input: WhiteboardElement[] = JSON.parse(raw);
      const { createWhiteboardElement } = await import(/* @vite-ignore */ "/@fs" + modelPath);
      const board = window.whiteboardFilePage!,
        current = board.getPage();
      const elements = input.map((o) => ({ ...createWhiteboardElement(o.id, o.type), ...o }));
      elements.push({
        ...createWhiteboardElement("label", "text"),
        text: "OUTSIDE_SCOPE",
        originalText: "OUTSIDE_SCOPE",
        x: 220,
        y: 420,
        width: 200,
        height: 32
      });
      if (!board.applyPage(current, { ...current.scene, elements })) throw Error("not editable");
      return board.getPage().scene.elements.length;
    },
    { raw: JSON.stringify(input), modelPath }
  );
}

test("automatic index of previously unread handwriting survives restarting offline", async ({ page, context }) => {
  test.skip(!host, "Requires the local vision host and a synthetic sample");
  test.setTimeout(140000);
  page.setDefaultTimeout(12000);
  page.setDefaultNavigationTimeout(65000);
  expect(host).toMatch(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/u);
  await page.addInitScript(
    (hostUrl) =>
      localStorage.setItem(
        "quirekit.ai.pi-provider-settings.v4",
        JSON.stringify({ version: 4, mode: "host", profiles: [], defaultProfileId: "", hostUrl })
      ),
    host!
  );
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const shelf = page.locator(".qk-books"),
    row = shelf.locator(".qk-books__row"),
    ready = shelf.locator('[data-ready="true"]');
  const field = shelf.getByRole("searchbox"),
    hit = shelf.locator("[data-passage]");
  const fixture = appointment(),
    requests: number[] = [];
  await context.route(host + "/v1/messages", async (route) => {
    const payload = route.request().postData() ?? "";
    if (payload.includes("OUTSIDE_SCOPE") || /周五|回访|14:30/u.test(payload) || requests.length >= 2) return route.abort();
    requests.push(Buffer.byteLength(payload));
    const objects = JSON.parse(payload)
      .context.messages.flatMap((m: { content: unknown }) => m.content)
      .map((part: { text?: string }) => (typeof part === "string" ? part : part.text))
      .find((text?: string) => text?.startsWith('{"objects"'));
    const count = JSON.parse(objects).objects.reduce((sum: number, item: { strokes?: number }) => sum + (item.strokes ?? 1), 0);
    console.log("automatic transcript POST", requests, "strokes", count);
    expect(count).toBe(requests.length === 1 ? 31 : 19);
    expect(requests.at(-1)).toBeLessThanOrEqual(262144);
    await route.continue();
  });
  await page.goto("/");
  await button("本机文件").click();
  await button("新建白板").click();
  const input = page.getByLabel("文件名", { exact: true });
  await input.fill("周会");
  await input.press("Enter");
  await expect(ready).toBeVisible();
  await button("文件列表").click();
  await expect(button("自动识别手迹")).toBeVisible();
  await button("自动识别手迹").click();
  const dialog = page.locator(".qk-whiteboard-overlay");
  await expect(dialog).toContainText("可能产生费用");
  await dialog.getByRole("button", { name: "自动识别手迹" }).click();
  await expect(row.locator("[data-index=ready]")).toContainText("手迹已索引");
  await shelf.locator(".qk-books__file").click();
  await expect(ready).toBeVisible();
  await button("添加一页").click();
  await expect(ready).toHaveAttribute("data-page", "2");
  expect(await write(page, fixture)).toBe(32);
  expect(requests).toHaveLength(0);
  await button("文件列表").click();
  await expect(row.locator("[data-index=ready]")).toContainText("手迹已索引", { timeout: 95000 });
  expect(requests).toHaveLength(1);
  await page.reload();
  await expect(button("本机文件")).toBeVisible();
  await context.setOffline(true);
  await button("本机文件").click();
  await field.fill("14:30");
  await expect(hit).toContainText("周五");
  await expect(hit.locator("img")).toBeVisible();
  await expect(hit).toContainText("第 2 页");
  if (process.env.QK_BOOK_SCREEN) await page.screenshot({ path: process.env.QK_BOOK_SCREEN + "-offline.png" });
  await hit.click();
  await expect(ready).toHaveAttribute("data-page", "2");
  const ids = await page.evaluate(() => window.whiteboardFilePage!.getSelectedIds!());
  expect([...ids].sort()).toEqual(
    fixture
      .slice(0, 19)
      .map((e) => e.id)
      .sort()
  );
  console.log("automatic index", requests, "bytes, selected", ids.length, "strokes");
  if (process.env.QK_BOOK_SCREEN) await page.screenshot({ path: process.env.QK_BOOK_SCREEN + "-located.png" });
  await button("文件列表").click();
  await expect(field).toHaveValue("14:30");
  await expect(hit).toBeFocused();
  await button("校正转写").click();
  const correction = page.getByLabel("校正后的文字", { exact: true });
  await correction.fill("周五 16:00 回访");
  await correction.press("Enter");
  await expect(hit).toHaveCount(0);
  await field.fill("16:00");
  await expect(hit).toHaveCount(1);
  // Erase the 3 and write a new zero last. Invalidate the corrected line only.
  await hit.click();
  await expect(ready).toHaveAttribute("data-page", "2");
  await page.evaluate(() => {
    const editor = window.whiteboardFilePage!,
      current = editor.getPage();
    const ink = [...current.scene.elements];
    ink[17] = { ...ink[17]!, isDeleted: true };
    ink.push({ ...ink[18]!, id: "rewrite", x: Number(ink[18]!.x) - 56 });
    if (!editor.applyPage(current, { ...current.scene, elements: ink })) throw Error("Cannot rewrite time");
  });
  await button("文件列表").click();
  await expect(hit).toHaveCount(0);
  await field.fill("");
  await expect(row.locator("[data-index=offline]")).toBeVisible();
  expect(requests).toHaveLength(1);
  await context.setOffline(false);
  await expect(row.locator("[data-index=ready]")).toContainText("手迹已索引", { timeout: 95000 });
  expect(requests).toHaveLength(2);
  await field.fill("14:30");
  await expect(hit).toHaveCount(0);
  await field.fill("回访");
  await expect(hit).toHaveCount(1);
  await field.fill("14:00");
  await expect(hit).toHaveCount(1);
  await hit.click();
  await expect(ready).toHaveAttribute("data-page", "2");
  const revised = await page.evaluate(() => window.whiteboardFilePage!.getSelectedIds!());
  expect([...revised].sort()).toEqual([...ids.filter((id) => id !== "s18"), "rewrite"].sort());
  if (process.env.QK_BOOK_SCREEN) await page.screenshot({ path: process.env.QK_BOOK_SCREEN + "-revised.png" });
  await button("文件列表").click();
  await field.fill("");
  await expect(button("清除手迹索引")).toBeVisible();
  await button("清除手迹索引").click();
  await dialog.getByRole("button", { name: "清除手迹索引" }).click();
  await expect(row.locator("[data-index=ready]")).toContainText("仅本机文字");
  await field.fill("16:00");
  await expect(hit).toHaveCount(0);
  await field.fill("OUTSIDE_SCOPE");
  await expect(hit).toHaveCount(1);
  await field.fill("14:00");
  await expect(hit).toHaveCount(0);
  expect(requests).toHaveLength(2);
});

test("private note corrections survive reopening offline without handwriting consent", async ({ page, context }) => {
  const shelf = page.locator(".qk-books");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const field = shelf.getByRole("searchbox"),
    match = shelf.locator("[data-passage]");
  const ready = shelf.locator('[data-ready="true"]');
  const requests: string[] = [];
  await context.route("**/v1/messages", (route) => {
    requests.push(route.request().method());
    return route.abort();
  });
  await page.goto("/");
  await button("本机文件").click();
  await button("新建白板").click();
  await page.getByLabel("文件名", { exact: true }).press("Enter");
  await expect(ready).toBeVisible();
  await write(page, [
    { id: "title", type: "text", text: "Meeting", originalText: "Meeting", x: 25, y: 78, width: 135, height: 26 }
  ]);
  await ready.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  const pane = page.locator(".qk-board-extension:visible");
  await pane.getByRole("button", { name: "提取文字" }).click();
  await pane.locator("p").filter({ hasText: "OUTSIDE_SCOPE" }).click();
  await page.keyboard.press("End");
  await page.keyboard.insertText(" 校对后周五开会");
  await expect(pane).toContainText("周五开会");
  await pane.getByRole("button", { name: "关闭" }).click();
  await button("文件列表").click();
  await field.fill("周五开会");
  await expect(match).toHaveCount(1);
  await page.reload();
  await button("本机文件").waitFor();
  await context.setOffline(true);
  await button("本机文件").click();
  await field.fill("周五开会");
  await expect(match).toHaveCount(1);
  await match.click();
  await expect(ready).toBeVisible();
  expect(await page.evaluate(() => window.whiteboardFilePage!.getSelectedIds!())).toEqual(["label"]);
  expect(requests).toHaveLength(0);
});
