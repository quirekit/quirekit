import { expect, test, type Page } from "@playwright/test";
import type { WhiteboardElement } from "@quirekit/whiteboard";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { checklist, purchases, refund, taskCases } from "./vision/layouts";
import { appointment } from "./vision/handwriting";

const host = process.env.QK_WHITEBOARD_VISION_HOST;
const modelPath = fileURLToPath(new URL("../../whiteboard/src/index.ts", import.meta.url));

// Real requests are opt-in. Provider credentials only live in the local AI host.
test.skip(!host, "Set QK_WHITEBOARD_VISION_HOST to run the live vision evaluation.");
test.use({ serviceWorkers: "block" });
test.beforeEach(async ({ page }) => {
  test.setTimeout(120_000);
  expect(host).toMatch(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/u);
  await page.addInitScript((hostUrl) => {
    localStorage.setItem("quirekit.ai.pi-provider-settings.v4", JSON.stringify({
      version: 4, mode: "host", profiles: [], defaultProfileId: "", hostUrl
    }));
  }, host);
});

/**
 * @param page - A fresh standalone editor with the optional notes extension.
 * @param sample - Only these synthetic objects may be sent to the selected model.
 * @param requests - Expected visual requests. A typed table stays entirely local.
 * @returns The rendered note from the approved range.
 */
async function organize(page: Page, sample: WhiteboardElement[], requests = 1) {
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async ({ input, modelPath }) => {
    const sample: WhiteboardElement[] = JSON.parse(input);
    const { createWhiteboardElement, createWhiteboardDocument } = await import(/* @vite-ignore */ "/@fs" + modelPath);
    const board = window.whiteboardDemo!;
    const scene = createWhiteboardDocument("evaluation").scene;
    const elements = sample.map(o => ({ ...createWhiteboardElement(o.id, o.type), ...o }));
    elements.push({ ...createWhiteboardElement("outside", "text"), text: "OUTSIDE_SCOPE", x: 40, y: 430 });
    await board.importScene(JSON.stringify({ ...scene, elements }));
    board.commands.selectObjects(sample.map(o => o.id));
  }, { input: JSON.stringify(sample), modelPath });
  let calls = 0;
  await page.route(host + "/v1/messages", async route => {
    const body = route.request().postData() ?? "";
    if (++calls > requests || body.includes("OUTSIDE_SCOPE")) return route.abort();
    expect(body.match(/"mimeType":"image\/png"/gu)).toHaveLength(1);
    if (sample.every(o => o.type === "freedraw")) expect(body).not.toMatch(/周五|14:30|回访/u);
    await route.continue();
  });
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  const pane = page.locator(".qk-board-extension");
  await expect(pane.locator("h1").or(pane.getByRole("button", { name: /重试|提取文字/u }).first()))
    .toBeVisible({ timeout: 100_000 });
  expect(calls).toBe(requests);
  await expect(pane.locator("h1")).toBeVisible();
  return pane;
}

test("reads Chinese ink without adding an English title or translations", async ({ page }) => {
  const ink = appointment();
  const pane = await organize(page, ink);
  const note = (await pane.locator("h1, p").allInnerTexts()).join(" ");
  expect(note).not.toMatch(/[a-z]/iu);
  expect(note).toMatch(/周五|星期五/u);
  expect(note).toContain("回访");
  const when = pane.locator("p").filter({ hasText: /14[:：]30/u }).first();
  await expect(when).toBeVisible();
  // A combined appointment cites both lines. A separate timestamp must exclude the second line.
  const cited = (await when.innerText()).includes("回访") ? ink : ink.slice(0, 19);
  await when.click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  const ids = await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
  expect([...ids].sort()).toEqual(cited.map(o => o.id).sort());
});

test("distinguishes flowchart steps from open tasks", async ({ page }) => {
  const pane = await organize(page, refund());
  await expect(pane.getByRole("checkbox")).toHaveCount(0);
  const body = await pane.locator("p").allInnerTexts();
  expect(body.join(" ")).toMatch(/客服.*财务.*原支付/u);
  expect(body).not.toContainEqual(expect.stringMatching(/^\s*[↓→]\s*$/u));
});

for (const [language, , , , , deadline] of taskCases) {
  test("preserves the open checkbox and original language of the exported note in " + language, async ({ page }) => {
    const pane = await organize(page, checklist(language));
    await expect(pane.getByRole("checkbox")).toHaveCount(1);
    await expect(pane.getByRole("checkbox")).not.toBeChecked();
    const download = page.waitForEvent("download");
    await pane.getByRole("button", { name: "导出笔记" }).click();
    await pane.getByRole("button", { name: "块文档 JSON" }).click();
    const file = await (await download).path();
    if (!file) throw new Error("The note was not downloaded");
    const doc = JSON.parse(await readFile(file, "utf8"));
    // The checkbox label belongs to the interface. Only document text should follow the source language.
    const lines = doc.content.flatMap((block: { content: { text: string }[] }) => block.content.map(node => node.text));
    expect(lines.join(" ")).not.toMatch(language === "zh" ? /[a-z]/iu : /\p{Script=Han}/u);
    expect(doc.content).toContainEqual(expect.objectContaining({
      attrs: expect.objectContaining({ wordNumbering: expect.objectContaining({ task: { checked: false } }) }),
      content: [expect.objectContaining({ text: expect.stringMatching(deadline) })]
    }));
  });
}

test("keeps table values and source links on the same row regardless of stacking order", async ({ page }) => {
  const { cells, grid } = purchases();
  const pane = await organize(page, [...cells, ...grid], 0);
  await expect(pane.locator("tr").nth(1).locator("td")).toHaveText(["墨盒","12","360"]);
  await expect(pane.locator("tr").nth(2).locator("td")).toHaveText(["标签纸","30","90"]);
  await pane.locator("td p").filter({hasText:"墨盒"}).click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  const ids = await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
  expect(ids).toEqual([cells.find(o => o.text === "墨盒")!.id]);
  expect(cells.some(o => o.y === 243 && ids.includes(o.id))).toBe(false);
});
