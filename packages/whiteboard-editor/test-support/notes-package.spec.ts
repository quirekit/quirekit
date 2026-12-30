import { test, expect, type Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { purchases } from "./vision/layouts";

const folder = process.env.QK_PACKAGE_OUTPUT;

/** @param page - Standalone host. @param file - One explicit file. @returns Import controls before a write. */
async function load(page: Page, file: string) {
  await page.evaluate(() => window.whiteboardDemo!.commands.openPanel("pageNotes"));
  const pane = page.locator(".qk-board-extension");
  const pick = page.waitForEvent("filechooser");
  await pane.getByRole("button", { name: "导入笔记" }).click();
  await (await pick).setFiles(file);
  return pane;
}

/** @param page - Mounted whiteboard. @returns Complete shared content, excluding notes. */
async function source(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.getScene());
}

test("carry only selected originals, cancel, append once and resolve private cells after undo and redo", async ({
  page
}, info) => {
  const { cells, grid } = purchases();
  const sample = [...cells, ...grid];
  const base = folder ?? info.outputDir;
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async (raw) => {
    const board = window.whiteboardDemo!;
    const elements = JSON.parse(raw);
    await board.importScene(
      JSON.stringify({
        ...(await board.getScene()),
        elements: [...elements, { ...elements[0], id: "secret", text: "PRIVATE", x: 760 }]
      })
    );
    board.commands.selectObjects(elements.map((item: { id: string }) => item.id));
  }, JSON.stringify(sample));
  const before = await source(page);
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  const pane = page.locator(".qk-board-extension");
  const click = (name: string) => pane.getByRole("button", { name, exact: true }).click();
  const cell = pane.locator("td").nth(4);
  await cell.locator("p").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("3");
  await expect(cell).toHaveText("123");
  await click("导出笔记");
  await click("笔记与原稿");
  await expect(pane).toContainText("17 个原稿对象");
  await click("取消");
  await click("笔记与原稿");
  const download = page.waitForEvent("download");
  await click("保存文件");
  const file = join(base, "web.qpack");
  await (await download).saveAs(file);
  const raw = await readFile(file, "utf8");
  expect(raw).not.toContain("PRIVATE");
  const data = JSON.parse(raw);
  expect(data.original.elements.map((v: { id: string }) => v.id)).toEqual(sample.map((e) => e.id));
  expect(data.note.note.edited).toEqual([data.note.note.grid.cells[4]]);
  await load(page, file);
  await expect(pane).toContainText("17 个原稿对象");
  if (folder) await page.screenshot({ path: join(base, "web-confirm.png") });
  await click("取消");
  expect(await source(page)).toEqual(before);
  await load(page, file);
  await click("追加原稿并存笔记");
  await expect(cell).toHaveText("123");
  const after = await source(page);
  expect(after.quirekitPages?.rest).toHaveLength(1);
  expect(after.quirekitPages?.rest[0]!.scene.elements).toEqual(data.original.elements);
  expect(JSON.stringify(after)).not.toContain(data.note.note.edited[0]);
  if (folder) await page.screenshot({ path: join(base, "web-import.png") });
  await cell.locator("p").click();
  await click("定位原迹");
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["210-150"]);
  await page.evaluate(() => window.whiteboardDemo!.commands.undo());
  expect(await source(page)).toEqual(before);
  await page.evaluate(() => window.whiteboardDemo!.commands.redo());
  expect(await source(page)).toEqual(after);
  await page.evaluate(() => window.whiteboardDemo!.commands.openPanel("pageNotes"));
  await click("表格");
  await expect(cell).toHaveText("123");
  await load(page, file);
  await click("仅保存笔记");
  await expect(cell).toHaveText("123");
  expect(await source(page)).toEqual(after);
  data.original.elements[0].version = 999;
  await writeFile(join(base, "damaged.qpack"), JSON.stringify(data));
  await load(page, join(base, "damaged.qpack"));
  await expect(pane.getByRole("alert")).toContainText("无法读取笔记");
  expect(await source(page)).toEqual(after);

  // An oversized book must not create a private note for a page that was never inserted.
  const count = () => page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith("quirekit.notes.")).length);
  const n = await count();
  await page.evaluate(async () => {
    const board = window.whiteboardDemo!;
    const scene = JSON.parse(JSON.stringify(await board.getScene()));
    const pages = scene.quirekitPages;
    const blank = { ...pages.rest[0].scene, elements: [] };
    pages.rest = Array.from({ length: 99 }, (_, i) => ({ id: "other-" + i, title: "", scene: blank }));
    await board.importScene(JSON.stringify(scene));
  });
  const full = await source(page);
  expect(full.quirekitPages?.rest).toHaveLength(99);
  await load(page, file);
  await click("追加原稿并存笔记");
  await expect(page.getByText("操作会超出白板容量限制")).toBeVisible();
  expect(await source(page)).toEqual(full);
  expect(await count()).toBe(n);
  await page.evaluate(async (raw) => {
    await window.whiteboardDemo!.importScene(raw);
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key.startsWith("quirekit.notes.")) throw new DOMException("Full", "QuotaExceededError");
      original.call(this, key, value);
    };
  }, JSON.stringify(before));
  await load(page, file);
  await click("追加原稿并存笔记");
  await expect(cell).toHaveText("123");
  await expect(pane.getByRole("alert")).toContainText("仅本次保留");
  expect(await count()).toBe(n);
  await click("本页笔记");
  await click("表格");
  await expect(cell).toHaveText("123");
});

test("open a desktop package offline and retain all edit marks when returning the file", async ({ page }) => {
  const path = process.env.QK_PACKAGE_DESKTOP;
  test.skip(!path, "Requires an edited package from GPUI");
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(() => window.whiteboardDemo!.commands.openPanel("pageNotes"));
  await expect(page.getByRole("button", { name: "导入笔记" })).toBeVisible();
  await page.context().setOffline(true);
  const pane = await load(page, join(path!, "desktop.qpack"));
  const click = (name: string) => pane.getByRole("button", { name, exact: true }).click();
  await click("追加原稿并存笔记");
  await expect(pane.locator("td")).toHaveText(["项目", "数量", "预算（元）", "墨盒", "123", "369", "标签纸", "30", "90"]);
  const cell = pane.locator("td p").last();
  await cell.click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("0");
  await expect(cell).toHaveText("900");
  await click("导出笔记");
  await click("笔记与原稿");
  const pending = page.waitForEvent("download");
  await click("保存文件");
  const file = join(path!, "returned.qpack");
  await (await pending).saveAs(file);
  const read = JSON.parse(await readFile(file, "utf8"));
  expect(read.original.elements).toEqual(JSON.parse(await readFile(join(path!, "desktop.qpack"), "utf8")).original.elements);
  const note = read.note.note;
  expect(note.edited.sort()).toEqual([4, 5, 8].map((i) => note.grid.cells[i]).sort());
  await pane.locator("td p").nth(5).click();
  await click("定位原迹");
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["389-150"]);
});
