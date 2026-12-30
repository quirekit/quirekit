import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

const exchange = process.env.QK_GPUI_EXCHANGE;
const agenda = process.env.QK_JOURNAL_INPUT;

test("locate an original in the independent copy relinked on desktop", async ({ page }) => {
  const root = process.env.QK_LINK_DESKTOP;
  test.skip(!root, "Needs the moved object and restored desktop copy");
  const raw = await readFile(join(root!, "link-1440.qboard"), "utf8");
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async input => {
    const board = window.whiteboardDemo!;
    await board.importScene(input);
    board.commands.openPanel("pageNotes");
  }, raw);
  const pane = page.locator(".qk-board-extension");
  const picker = page.waitForEvent("filechooser");
  await pane.getByRole("button", { name: "导入笔记" }).click();
  await (await picker).setFiles(join(root!, "link-1440.qnote"));
  await expect(pane).toContainText("原迹与本页匹配");
  await pane.getByRole("button", { name: "保存副本" }).click();
  await expect(pane.getByRole("checkbox")).toBeChecked();
  await expect(pane.locator("p").first()).toHaveText("Saturday at two");
  await pane.locator("p").first().click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  await expect(pane).toBeHidden();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["a"]);
});

test("confirm only the cited handwritten time with a live model", async ({ page }) => {
  const host = process.env.QK_WHITEBOARD_VISION_HOST;
  const root = process.env.QK_REVIEW_INPUT;
  test.skip(!host || !root, "Requires the local host and the exported 31-stroke desktop example");
  test.setTimeout(135_000);
  expect(host).toMatch(/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/u);
  const input = join(root!, "outgoing.qnote");
  const before = JSON.parse(await readFile(input, "utf8")).note;
  expect(before.content.content[1].content[0].text).toEqual("周五 14:45");
  expect(before.links[before.content.content[1].attrs.blockId]).toHaveLength(19);
  const source = await readFile(join(root!, "source.qboard"), "utf8");
  await page.addInitScript(url => {
    localStorage.setItem("quirekit.ai.pi-provider-settings.v4", JSON.stringify({
      version: 4, mode: "host", profiles: [], defaultProfileId: "", hostUrl: url
    }));
  }, host);
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  const sizes: number[] = [];
  await page.route(host + "/v1/messages", async route => {
    const body = route.request().postData()!;
    sizes.push(Buffer.byteLength(body));
    if (sizes.at(-1)! > 262144 || /周五|回访|14:45/u.test(body)) return route.abort();
    await route.continue();
  });
  await page.evaluate(async json => {
    const board = window.whiteboardDemo!;
    await board.importScene(json);
    board.commands.openPanel("pageNotes");
  }, source);
  const pane = page.locator(".qk-board-extension");
  const button = (name: string) => pane.getByRole("button", { name, exact: true });
  const picker = page.waitForEvent("filechooser");
  await button("导入笔记").click();
  await (await picker).setFiles(input);
  await button("保存副本").click();
  const time = pane.locator(".qk-html-editor p").first();
  await expect(time).toHaveText("周五 14:45");
  await time.click();
  const start = Date.now();
  await button("重新识别本段").click();
  await expect(pane.locator(".qk-notes-review p").last()).toContainText("14:30", { timeout: 110_000 });
  const versions = await pane.locator(".qk-notes-review p").allTextContents();
  console.log(JSON.stringify({ sizes, versions, elapsed: Date.now()-start }));
  expect(versions).toHaveLength(2);
  expect(versions[0]).toBe("周五 14:45");
  expect(versions[1]).not.toContain("回访");
  expect(sizes).toHaveLength(1);
  await page.screenshot({ path: join(root!, "web-review.png") });
  await button("使用识别结果").click();
  await expect(time).toHaveText(versions[1]!);
  await button("导出笔记").click();
  const download = page.waitForEvent("download");
  await button("可编辑笔记（含原迹关联）").click();
  const target = join(root!, "web-review.qnote");
  await (await download).saveAs(target);
  const saved = JSON.parse(await readFile(target, "utf8")).note;
  expect(saved.links).toEqual(before.links);
  expect(saved.content.content[1].content[0].text).toBe(versions[1]);
  expect(saved.content.content[2].content[0].text).toBe("回访");
  expect(saved.revision).toEqual(before.revision + 1);
  await time.click();
  await button("定位原迹").click();
  const ids = await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
  expect(ids).toEqual(Array.from({ length: 19 }, (_, i) => "0-s" + (i + 1)));
});

test("correct a desktop note offline and return its exact handwritten references", async ({ page }) => {
  test.skip(!exchange, "Requires the desktop export for the synthetic 31-stroke page");
  const root = exchange!;
  const source = await readFile(join(root, "source.qboard"), "utf8");
  const input = join(root, "outgoing.qnote");
  const before = JSON.parse(await readFile(input, "utf8")).note;
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async json => {
    const board = window.whiteboardDemo!;
    await board.importScene(json);
    board.commands.openPanel("pageNotes");
  }, source);

  const pane = page.locator(".qk-board-extension");
  await expect(pane.getByRole("button", { name: "导入笔记" })).toBeVisible();
  await page.context().setOffline(true);
  const chooser = page.waitForEvent("filechooser");
  await pane.getByRole("button", { name: "导入笔记" }).click();
  await (await chooser).setFiles(input);
  await expect(pane).toContainText("原迹与本页匹配");
  await pane.getByRole("button", { name: "保存副本" }).click();
  const time = pane.locator("p").first();
  await expect(time).toHaveText("周五 14:45");
  await pane.locator("h1").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("（已校正）");
  await time.click();
  await page.keyboard.press("End");
  await page.keyboard.press("Backspace");
  await page.keyboard.insertText("8");
  await expect(time).toHaveText("周五 14:48");
  await page.screenshot({ path: join(root, "web.png") });
  await pane.getByRole("button", { name: "导出笔记" }).click();
  const download = page.waitForEvent("download");
  await pane.getByRole("button", { name: "可编辑笔记（含原迹关联）", exact: true }).click();
  const exported = join(root, "web.qnote");
  await (await download).saveAs(exported);
  const after = JSON.parse(await readFile(exported, "utf8")).note;
  expect(after.revision).toBeGreaterThan(before.revision);
  expect(after.content.content[0].content[0].text).toContain("（已校正）");
  expect(after.content.content[1].content[0].text).toBe("周五 14:48");
  expect(after.edited).toHaveLength(2);
  expect(after.links).toEqual(before.links);
  // Confirming a copy adopts the host document. The page, object revisions and scope must survive.
  expect(after.source).toEqual({ ...before.source, documentId: "standalone-whiteboard" });
  await time.click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  await expect(pane).toBeHidden();
  const ids = await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
  expect(ids).toEqual(Array.from({ length: 19 }, (_, i) => "0-s" + (i + 1)));
});

test("follow the last row and the second of two identical handwritten lines in a Rust agenda", async ({ page }) => {
  test.skip(!agenda, "Requires the Rust note from the same small agenda input");
  const root = agenda!;
  const raw = await readFile(join(root, "small.qboard"), "utf8");
  const answers = JSON.parse(await readFile(join(root, "small.key.json"), "utf8"));
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async input => {
    const board = window.whiteboardDemo!;
    await board.importScene(input);
    board.commands.openPanel("pageNotes");
  }, raw);
  const pane = page.locator(".qk-board-extension");
  const picker = page.waitForEvent("filechooser");
  await pane.getByRole("button", { name: "导入笔记" }).click();
  await (await picker).setFiles(join(root, "small.native.qnote"));
  await expect(pane).toContainText("原迹与本页匹配");
  await pane.getByRole("button", { name: "保存副本" }).click();
  const paragraphs = pane.locator("p");
  await expect(paragraphs).toHaveCount(22);
  const before = await page.evaluate(() => window.whiteboardDemo!.getScene());
  for (const index of [21, 9]) {
    const original = JSON.parse(raw).elements.find((item: { id: string }) => item.id === answers[index].ids[0]);
    const at = await page.evaluate(async item => {
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const { point, k } = window.whiteboardDemo!.getViewport!()!;
      const box = document.querySelector(".qk-board-canvas")!.getBoundingClientRect();
      return {
        x: box.x + box.width / 2 + (item.x + item.points[1][0] - point.x) * k,
        y: box.y + box.height / 2 + (item.y + item.points[1][1] - point.y) * k
      };
    }, original);
    await page.mouse.click(at.x, at.y);
    await expect(paragraphs.nth(index)).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.insertText("已确认 " + index);
    await expect(paragraphs.nth(index)).toHaveText("已确认 " + index);
    await page.screenshot({ path: join(root, "locate-" + index + ".png") });
  }
  await expect(paragraphs.nth(8)).toContainText("09:10");
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(before);
  await pane.getByRole("button", { name: "定位原迹" }).click();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(answers[9].ids);
});
