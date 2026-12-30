import { test, expect, type Page } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { appointment } from "./vision/handwriting";
import type { WhiteboardElement } from "@quirekit/whiteboard";
import { purchases } from "./vision/layouts";

const directory = process.env.QK_TABLE_OUTPUT;

/** @param page - New standalone host. @returns Private table ready to edit without vision. */
async function openTable(page: Page) {
  const { cells, grid } = purchases();
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  const scene = await page.evaluate(async (elements) => {
    const board = window.whiteboardDemo!;
    await board.importScene(JSON.stringify({ ...(await board.getScene()), elements: JSON.parse(elements) }));
    return JSON.stringify(await board.getScene());
  }, JSON.stringify([...cells, ...grid]));
  await page.route("**/v1/messages", (route) => route.abort());
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  const pane = page.locator(".qk-board-extension");
  await expect(pane.locator("td")).toHaveCount(9);
  await expect(pane.locator("tr").first().locator("td")).toHaveText(["项目", "数量", "预算（元）"]);
  await expect(pane.locator("tr").nth(1).locator("td")).toHaveText(["墨盒", "12", "360"]);
  await expect(pane.locator("tr").nth(2).locator("td")).toHaveText(["标签纸", "30", "90"]);
  if (directory) await writeFile(join(directory, "purchase.qboard"), scene);
  return pane;
}

test("edit just one cell offline, undo it, reopen the table and locate the original number", async ({ page }, info) => {
  const pane = await openTable(page);
  const cell = pane.locator("td").nth(4);
  const click = (name: string) => pane.getByRole("button", { name, exact: true }).click();
  await page.context().setOffline(true);
  await cell.locator("p").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("5");
  await expect(cell).toHaveText("125");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(cell).toHaveText("12");
  await page.keyboard.press("End");
  await page.keyboard.insertText("3");
  await expect(cell).toHaveText("123");
  await click("本页笔记");
  await click("表格");
  await expect(pane.locator("td")).toHaveText(["项目", "数量", "预算（元）", "墨盒", "123", "360", "标签纸", "30", "90"]);
  if (directory) await page.screenshot({ path: join(directory, "purchase-web.png") });
  await click("导出笔记");
  const wait = page.waitForEvent("download");
  await click("可编辑笔记（含原迹关联）");
  const output = directory ? join(directory, "purchase-web.qnote") : info.outputPath("purchase.qnote");
  await (await wait).saveAs(output);
  const { note, version } = JSON.parse(await readFile(output, "utf8"));
  expect(version).toBe(2);
  expect(note.grid.columns).toBe(3);
  expect(note.edited).toEqual([note.grid.cells[4]]);
  expect(note.links[note.edited[0]]).toEqual([5]);
  await click("导出笔记");
  const md = page.waitForEvent("download");
  await click("Markdown");
  const path = directory ? join(directory, "purchase-web.md") : info.outputPath("purchase.md");
  await (await md).saveAs(path);
  expect(await readFile(path, "utf8")).toContain("| 墨盒 | 123 | 360 |");
  await click("导出笔记");
  const json = page.waitForEvent("download");
  await click("块文档 JSON");
  const doc = directory ? join(directory, "purchase-block.json") : info.outputPath("block.json");
  await (await json).saveAs(doc);
  const body = JSON.parse(await readFile(doc, "utf8")).content;
  expect(body[1].type).toBe("wordTable");
  expect(body[1].content[1].content[1].content[0].content[0].text).toBe("123");
  await cell.locator("p").click();
  await click("定位原迹");
  await expect(pane).toBeHidden();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["210-150"]);
});

test("open the local and corrected desktop tables offline and return both references", async ({ page }) => {
  const input = process.env.QK_TABLE_NATIVE;
  test.skip(!input, "Requires GPUI exports");
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async (json) => {
    const board = window.whiteboardDemo!;
    await board.importScene(json);
    board.commands.openPanel("pageNotes");
  }, await readFile(join(input!, "purchase.qboard"), "utf8"));
  const pane = page.locator(".qk-board-extension");
  const click = (name: string) => pane.getByRole("button", { name, exact: true }).click();
  for (const kind of ["local", "purchase-native"]) {
    const file = join(input!, kind + "-1440.qnote");
    const original = JSON.parse(await readFile(file, "utf8")).note;
    const wait = page.waitForEvent("filechooser");
    await click("导入笔记");
    await page.context().setOffline(true);
    await (await wait).setFiles(file);
    await expect(pane).toContainText("原迹与本页匹配");
    await click("保存副本");
    const expected = kind === "local" ? ["12", "360"] : ["123", "369"];
    await expect(pane.locator("td")).toHaveText(["项目", "数量", "预算（元）", "墨盒", ...expected, "标签纸", "30", "90"]);
    await pane.locator("td p").last().click();
    await page.keyboard.press("End");
    await page.keyboard.insertText("0");
    await expect(pane.locator("td").last()).toHaveText("900");
    await click("导出笔记");
    const download = page.waitForEvent("download");
    await click("可编辑笔记（含原迹关联）");
    const path = join(input!, kind + "-returned.qnote");
    await (await download).saveAs(path);
    const after = JSON.parse(await readFile(path, "utf8")).note;
    expect(after.grid).toEqual(original.grid);
    expect(after.edited).toEqual([...original.edited, original.grid.cells[8]]);
    expect(after.links).toEqual(original.links);
    expect(after.source.items).toEqual(original.source.items);
    if (kind === "local") await click("本页笔记");
  }
  await pane.locator("td p").nth(5).click();
  await click("定位原迹");
  await expect(pane).toBeHidden();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["389-150"]);
});

/** @returns Six duplicate appointments in separate cells with hand-drawn borders and typed row labels. */
function schedule(): WhiteboardElement[] {
  const elements: WhiteboardElement[] = [];
  const label = (id: string, text: string, x: number, y: number) =>
    elements.push({ id, type: "text", text, originalText: text, x: x + 16, y: y + 42, width: 100, height: 36, fontSize: 25 });
  for (const [i, x] of [0, 160, 720, 1040].entries()) {
    if (i < 3) label("head-" + i, ["序号", "时间", "安排"][i]!, x, 0);
    elements.push({
      id: "v" + i,
      type: "freedraw",
      x,
      y: 0,
      width: 1,
      height: 980,
      points: [
        [0, 0],
        [1, 980]
      ]
    });
  }
  for (let r = 0; r < 8; r++) {
    elements.push({
      id: "h" + r,
      type: "freedraw",
      x: 0,
      y: r * 140,
      width: 1040,
      height: 1,
      points: [
        [0, 0],
        [1040, 1]
      ]
    });
    if (r === 0 || r === 7) continue;
    label("label-" + r, "R-" + r, 0, r * 140);
    for (const [i, stroke] of appointment().entries()) {
      const time = i < 19;
      elements.push({
        ...stroke,
        id: r + "-" + stroke.id,
        x: Number(stroke.x) + (time ? 148 : 720),
        y: Number(stroke.y) - (time ? 80 : 206) + r * 140 + 16
      });
    }
  }
  return elements.reverse();
}

test("split handwritten table preserves all twelve cells and never uploads native labels", async ({ page }) => {
  const host = process.env.QK_WHITEBOARD_VISION_HOST;
  test.skip(!host || !directory, "Only send the synthetic grid to an explicitly configured local host");
  test.setTimeout(180_000);
  expect(host).toMatch(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/u);
  await page.addInitScript(
    (url) =>
      localStorage.setItem(
        "quirekit.ai.pi-provider-settings.v4",
        JSON.stringify({
          version: 4,
          mode: "host",
          profiles: [],
          defaultProfileId: "",
          hostUrl: url
        })
      ),
    host
  );
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  const scene = await page.evaluate(async (elements) => {
    const board = window.whiteboardDemo!;
    await board.importScene(JSON.stringify({ ...(await board.getScene()), elements: JSON.parse(elements) }));
    return JSON.stringify(await board.getScene());
  }, JSON.stringify(schedule()));
  await writeFile(join(directory!, "schedule.qboard"), scene);
  const sizes: number[] = [];
  await page.route(host + "/v1/messages", async (route) => {
    const body = route.request().postData()!;
    sizes.push(Buffer.byteLength(body));
    if (/R-[1-6]|序号/u.test(body) || sizes.at(-1)! > 262144 || sizes.length > 10) return route.abort();
    await route.continue();
  });
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  const pane = page.locator(".qk-board-extension");
  await expect(pane.locator("h1").or(pane.getByRole("button", { name: "重试" }))).toBeVisible({ timeout: 155000 });
  const cells = await pane.locator("td").allTextContents();
  console.log(JSON.stringify({ sizes, cells }));
  await page.screenshot({ path: join(directory!, "schedule-web.png") });
  expect(cells).toHaveLength(21);
  expect(cells.slice(0, 3)).toEqual(["序号", "时间", "安排"]);
  const click = (name: string) => pane.getByRole("button", { name, exact: true }).click();
  await click("导出笔记");
  const download = page.waitForEvent("download");
  await click("可编辑笔记（含原迹关联）");
  const path = join(directory!, "schedule-web.qnote");
  await (await download).saveAs(path);
  const note = JSON.parse(await readFile(path, "utf8")).note;
  for (let r = 1; r <= 6; r++) {
    expect(cells[3 * r]).toBe("R-" + r);
    expect(cells[3 * r + 1]).toMatch(/^周五\s*14[:：]30$/u);
    expect(cells[3 * r + 2]).toBe("回访");
    for (const k of [1, 2]) {
      const refs = note.links[note.grid.cells[3 * r + k]].map((n: number) => note.source.items[n - 1].id);
      const ids = Array.from({ length: k === 1 ? 19 : 12 }, (_, i) => r + "-s" + (k === 1 ? i + 1 : i + 20));
      expect(refs).toEqual(ids.reverse());
    }
  }
  expect(sizes.length).toBeGreaterThanOrEqual(2);
});
