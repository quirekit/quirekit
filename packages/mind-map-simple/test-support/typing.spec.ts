import { expect, test } from "./browser";
import type {} from "./types";

test.beforeEach(async ({ page }) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(async () => { await window.mindMapHarness.mount(); await window.mindMapHarness.editors[0]!.center(); });
});

/** @param page - Test page. @returns Text of the main topic's children. */
const branches = (page: import("@playwright/test").Page) => page.evaluate(async () => (await window.mindMapHarness.editors[0]!.getDocument()).root.children.map(node => node.text));

test("text typed right after Enter names the new topic, and typing on a selected topic replaces its text", async ({ page }) => {
  const before = await branches(page);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.select("n1"));
  await page.keyboard.press("Enter"); await page.keyboard.type("hello", { delay: 10 });
  await expect(page.locator("#first .smm-node text").filter({ hasText: /^hello$/ })).toHaveCount(1);
  await page.keyboard.type(" world"); await page.keyboard.press("Enter");
  expect(await branches(page)).toEqual([before[0], "hello world", ...before.slice(1)]);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.focus());
  await page.keyboard.type("new"); await page.keyboard.press("Enter");
  expect(await branches(page)).toEqual([before[0], "new", ...before.slice(1)]);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.execute("undo"));
  expect(await branches(page)).toEqual([before[0], "hello world", ...before.slice(1)]);
});

test("an input method composes its first character on a selected and on a new topic", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Composition is driven through the Chromium protocol");
  const client = await page.context().newCDPSession(page), before = await branches(page);
  /** Composes one word like a pinyin keyboard. */
  async function compose(): Promise<void> {
    for (const text of ["n", "ni", "ni hao"]) await client.send("Input.imeSetComposition", { text, selectionStart: text.length, selectionEnd: text.length });
    await client.send("Input.insertText", { text: "你好" });
  }
  await page.evaluate(() => window.mindMapHarness.editors[0]!.select("n1"));
  await compose(); await page.keyboard.press("Enter");
  expect(await branches(page)).toEqual(["你好", ...before.slice(1)]);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.focus());
  await page.keyboard.press("Enter"); await compose();
  await expect(page.locator("#first .smm-node text").filter({ hasText: /^你好$/ })).toHaveCount(2);
  await page.keyboard.press("Enter");
  expect(await branches(page)).toEqual(["你好", "你好", ...before.slice(1)]);
});

test("committed words keep their order while Enter is still creating the topic", async ({ page }) => {
  const before = await branches(page);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.select("n1"));
  // Characters without a key press are inserted the way an input method commits them.
  await page.keyboard.press("Enter"); await page.keyboard.type("第一个");
  await expect(page.locator("#first .smm-node text").filter({ hasText: /^第一个$/ })).toHaveCount(1);
  await page.keyboard.press("Enter");
  expect(await branches(page)).toEqual([before[0], "第一个", ...before.slice(1)]);
});
