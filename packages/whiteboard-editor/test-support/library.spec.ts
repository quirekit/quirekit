import { expect, test } from "@playwright/test";
import type { WhiteboardEditor } from "../src/board/types";
import { join } from "node:path";

declare global {
  interface Window {
    /** Live library input target. */ whiteboardFilePage?: WhiteboardEditor;
  }
}
const samples = process.env.QK_BOOK_OUTPUT;
test("switch pages and restore an automatically saved draft without replacing the outer board", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const shelf = page.locator(".qk-books"),
    canvas = shelf.locator(".qk-board-canvas").first();
  const ready = shelf.locator('[data-ready="true"]');
  await button("本机文件").click();
  await expect(shelf.getByText("还没有本机文件")).toBeVisible();
  await button("新建白板").click();
  await page.getByLabel("文件名", { exact: true }).fill("会议手稿");
  await page.getByLabel("文件名", { exact: true }).press("Enter");
  await expect(ready).toBeVisible();
  await button("添加一页").click();
  await expect(ready).toHaveAttribute("data-page", "2");
  await page.evaluate(() => window.whiteboardFilePage!.setTool("rectangle"));
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 110, box.y + 130);
  await page.mouse.down();
  await page.mouse.move(box.x + 220, box.y + 205, { steps: 8 });
  await page.mouse.up();
  await expect(shelf.getByText("草稿已保存", { exact: true })).toBeVisible();
  await page.reload();
  await button("本机文件").click();
  await shelf.locator(".qk-books__file").filter({ hasText: "会议手稿" }).click();
  await button("恢复草稿").click();
  await expect(ready).toHaveAttribute("data-page", "1");
  await button("下一页").click();
  await expect(ready).toHaveAttribute("data-page", "2");
  expect(await page.evaluate(() => window.whiteboardFilePage!.getPage().scene.elements.map((e) => e.type))).toEqual([
    "rectangle"
  ]);
  await button("文件列表").click();
  await button("回到白板").click();
  await expect(shelf).toHaveCount(0);
  expect(
    await page.evaluate(() => (window as Window & { whiteboardDemo: WhiteboardEditor }).whiteboardDemo.getPage().scene.elements)
  ).toEqual([]);
});
test("open the portable 200-page book and edit its last page", async ({ page }) => {
  test.skip(!samples, "Needs the portable Web and Rust book");
  test.setTimeout(120000);
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const shelf = page.locator(".qk-books");
  await button("本机文件").click();
  await shelf.locator('input[type="file"]').setInputFiles(join(samples!, "native.qbook"));
  const ready = shelf.locator('[data-ready="true"]');
  await expect(ready).toHaveAttribute("data-page", "1", { timeout: 60000 });
  const jump = shelf.getByLabel("输入页码并回车");
  await jump.fill("200");
  await jump.press("Enter");
  await expect(ready).toHaveAttribute("data-page", "200");
  expect(
    await page.evaluate(() => window.whiteboardFilePage!.getPage().scene.elements.filter((e) => e.type === "freedraw").length)
  ).toBe(500);
  await page.evaluate(() => window.whiteboardFilePage!.setTool("rectangle"));
  const box = (await shelf.locator(".qk-board-canvas").first().boundingBox())!;
  await page.mouse.move(box.x + 190, box.y + 160);
  await page.mouse.down();
  await page.mouse.move(box.x + 240, box.y + 230, { steps: 8 });
  await page.mouse.up();
  await button("保存").click();
  await expect(shelf.getByText("已保存", { exact: true })).toBeVisible();
  await button("上一页").click();
  await expect(ready).toHaveAttribute("data-page", "199");
  await button("下一页").click();
  await expect(ready).toHaveAttribute("data-page", "200");
  expect(await page.evaluate(() => window.whiteboardFilePage!.getPage().scene.elements.at(-1)!.type)).toBe("rectangle");
});

test("a stale window can keep its own page without overwriting the winning file", async ({ page, context }) => {
  test.setTimeout(90000);
  const other = await context.newPage();
  const shelf = (p: typeof page) => p.locator(".qk-books");
  const active = (p: typeof page) => shelf(p).locator('[data-ready="true"]');
  const button = (p: typeof page, name: string) => p.getByRole("button", { name, exact: true });
  const name = (p: typeof page) => p.getByLabel("文件名", { exact: true });
  const draw = async (p: typeof page, tool: "rectangle" | "ellipse") => {
    await p.bringToFront();
    await expect(active(p)).toBeVisible();
    await p.evaluate((tool) => window.whiteboardFilePage!.setTool(tool), tool);
    const area = (await active(p).locator(".qk-board-canvas").first().boundingBox())!;
    await p.mouse.move(area.x + 240, area.y + 130);
    await p.mouse.down();
    await p.mouse.move(area.x + 310, area.y + 200, { steps: 6 });
    await p.mouse.up();
    await button(p, "保存").click();
  };
  try {
    await page.goto("/");
    await button(page, "本机文件").click();
    await button(page, "新建白板").click();
    await name(page).fill("同名");
    await name(page).press("Enter");
    await expect(active(page)).toBeVisible();
    await other.goto("/");
    await button(other, "本机文件").click();
    await shelf(other).locator(".qk-books__file").click();
    await expect(active(other)).toBeVisible();
    await draw(page, "rectangle");
    await expect(shelf(page).getByText("已保存", { exact: true })).toBeVisible();
    await draw(other, "ellipse");
    await expect(shelf(other).getByRole("alert")).toContainText("文件已在别处修改");
    await button(other, "将当前页另存为新文件").click();
    await name(other).fill("同名");
    await name(other).press("Enter");
    await expect(shelf(other).getByRole("alert")).toHaveCount(0);
    await button(other, "文件列表").click();
    await expect(shelf(other).locator(".qk-books__file")).toHaveCount(2);
    const shapes = [];
    for (const index of [0, 1]) {
      await shelf(other).locator(".qk-books__file").nth(index).click();
      await expect(active(other)).toBeVisible();
      shapes.push(await other.evaluate(() => window.whiteboardFilePage!.getPage().scene.elements[0]!.type));
      await button(other, "文件列表").click();
    }
    expect(shapes.sort()).toEqual(["ellipse", "rectangle"]);
  } finally {
    await other.close();
  }
});
