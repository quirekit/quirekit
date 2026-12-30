import { expect, test } from "./browser";
import type {} from "./types";

const active = '#first [contenteditable="true"]:not([data-qk-mind-typing])';

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(async () => {
    await window.mindMapHarness.mount();
    const editor = window.mindMapHarness.editors[0]!;
    editor.setZoom(1); await editor.center(); editor.select("n0");
  });
});

test("Escape restores the old title and removes a projected draft", async ({ page }) => {
  await page.evaluate(() => window.mindMapHarness.editors[0]!.execute("edit-text"));
  const input = page.locator(active);
  await input.fill("放弃修改");
  await expect(page.locator("#first .smm-node text").filter({ hasText: "放弃修改" })).toHaveCount(1);
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  const state = await page.evaluate(() => window.mindMapHarness.editors[0]!.getState());
  expect(state).toMatchObject({ selectedId: "n0", canUndo: false, editingText: false });
  expect(await page.evaluate(async () => (await window.mindMapHarness.editors[0]!.getDocument()).root.text)).toBe("时间管理");
  await expect(page.locator("#first .smm-node text").filter({ hasText: "时间管理" })).toHaveCount(1);
});

test("Escape drops a pending child and preserves the previous redo branch", async ({ page }) => {
  const original = await page.evaluate(async () => {
    const editor = window.mindMapHarness.editors[0]!;
    editor.select("n1");
    await editor.execute("toggle-collapse");
    const before = await editor.getDocument();
    await editor.execute("toggle-collapse");
    await editor.execute("undo");
    editor.select("n1");
    await editor.execute("add-child");
    return before;
  });
  const input = page.locator(active);
  await input.fill("临时工作");
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  const after = await page.evaluate(async () => {
    const editor = window.mindMapHarness.editors[0]!;
    return { document: await editor.getDocument(), state: editor.getState() };
  });
  expect(after.document).toEqual(original);
  expect(after.state).toMatchObject({ selectedId: "n1", canRedo: true });
  const redo = await page.evaluate(async () => {
    const editor = window.mindMapHarness.editors[0]!;
    await editor.execute("redo");
    return editor.getDocument();
  });
  expect(redo.root.children[0]!.collapsed).toBe(false);
});

test("a Chinese slash folds on the canvas and stays literal in a title", async ({ page }) => {
  const folded = await page.evaluate(async () => {
    const editor = window.mindMapHarness.editors[0]!;
    editor.select("n1");
    const key = new KeyboardEvent("keydown", { key: "、", code: "Slash", bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(key);
    return { handled: key.defaultPrevented, first: (await editor.getDocument()).root.children[0] };
  });
  expect(folded.handled).toBe(true);
  expect(folded.first).toMatchObject({ text: "主题 1 · 本周计划", collapsed: true });
  await page.evaluate(() => window.mindMapHarness.editors[0]!.execute("edit-text"));
  await page.locator(active).fill("工作、休息/学习");
  await page.locator(active).press("Enter");
  const map = await page.evaluate(() => window.mindMapHarness.editors[0]!.getDocument());
  expect(map.root.children[0]!.text).toBe("工作、休息/学习");
});

test("double clicking between characters places a caret at that boundary", async ({ page }) => {
  const label = page.locator("#first .smm-node text").filter({ hasText: /^时间管理$/ });
  await label.dblclick();
  await expect(page.locator(active)).toBeFocused();
  await page.keyboard.insertText("的");
  await page.locator(active).press("Enter");
  const map = await page.evaluate(() => window.mindMapHarness.editors[0]!.getDocument());
  expect(map.root.text).toBe("时间的管理");
});

test("a cancelled title leaves the previous Tab level in the recovery snapshot", async ({ page }) => {
  const input = page.locator(active);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.execute("add-child"));
  await input.fill("确定保留");
  await input.press("Tab");
  await expect(input).not.toHaveText("确定保留");
  await input.fill("未确认");
  await expect.poll(() => page.evaluate(() => JSON.stringify(window.mindMapHarness.editors[0]!.captureDraft()))).toContain("未确认");
  await input.press("Escape");
  await expect(input).toHaveCount(0);
  const draft = await page.evaluate(async () => {
    const editor = window.mindMapHarness.editors[0]!;
    const saved = await editor.getDocument();
    return { saved, draft: editor.captureDraft(), state: editor.getState() };
  });
  expect(draft.saved.root.children.at(-1)).toMatchObject({ text: "确定保留", children: [] });
  expect(draft.draft).toEqual(draft.saved);
  expect(draft.state).toMatchObject({ canUndo: true, canRedo: false, editingText: false });
});

test("cancel sibling, parent and floating topics without leaving placeholder history", async ({ page }) => {
  for (const action of ["add-sibling", "add-parent", "add-free"] as const) {
    const original = await page.evaluate(async command => {
      const editor = window.mindMapHarness.editors[0]!;
      editor.select("n1");
      const before = await editor.getDocument();
      await editor.execute(command);
      return before;
    }, action);
    const input = page.locator(active);
    await expect(input).toBeFocused();
    await input.press("Escape");
    await expect(input).toHaveCount(0);
    const result = await page.evaluate(async () => {
      const editor = window.mindMapHarness.editors[0]!;
      return { document: await editor.getDocument(), state: editor.getState() };
    });
    expect(result.document, action).toEqual(original);
    expect(result.state, action).toMatchObject({ selectedId: "n1", canRedo: false, canUndo: false });
  }
});

test("a committed slash from the waiting IME field cannot rename a branch", async ({ page }) => {
  const branch = page.locator("#first .smm-node text").filter({ hasText: /^主题 1 · 本周计划$/ });
  await branch.click();
  await expect(page.locator("#first [data-qk-mind-typing]")).toBeFocused();
  await page.keyboard.insertText("、");
  const saved = await page.evaluate(() => window.mindMapHarness.editors[0]!.getDocument());
  expect(saved.root.children[0]).toMatchObject({ text: "主题 1 · 本周计划", collapsed: true });
});
