import { expect, test } from "./browser";
import type {} from "./types";

test("undo admitted before native composition leaves the text session and history intact", async ({ page }) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  const result = await page.evaluate(async () => {
    const harness = window.mindMapHarness;
    let input: HTMLElement | undefined;
    await harness.mount(5, "first", { beforeMutation: async () => {
      if (!input) return;
      input.dispatchEvent(new CompositionEvent("compositionstart", { data: "", bubbles: true }));
      input.dispatchEvent(new CompositionEvent("compositionupdate", { data: "中", bubbles: true }));
    } });
    const editor = harness.editors[0]!;
    editor.select("n0"); await editor.execute("add-child");
    input = document.querySelector<HTMLElement>("#first .smm-node-edit-wrap")!;
    const selected = editor.getState().selectedId;
    await editor.execute("undo");
    const during = editor.getState();
    input.dispatchEvent(new CompositionEvent("compositionend", { data: "中", bubbles: true }));
    input = undefined;
    await editor.execute("undo");
    return { selected, during, after: await editor.getDocument(), errors: harness.errors };
  });
  expect(result.during).toMatchObject({ selectedId: result.selected, editingText: true, composing: true, canUndo: true });
  expect(result.after.root.children).toHaveLength(4);
  expect(result.errors).toEqual([]);
});

test("queued writes recheck readonly and destruction without poisoning subsequent commands", async ({ page }) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(() => window.mindMapHarness.mount(5));
  const outcome = await page.evaluate(async () => {
    const editor = window.mindMapHarness.editors[0]!;
    editor.select("n0");
    const pending = editor.execute("add-child");
    editor.setReadOnly(true);
    const rejected = await pending.then(() => false, () => true);
    const readOnlySource = await editor.getDocument();
    editor.setReadOnly(false); editor.select("n0"); await editor.execute("add-child");
    const edited = await editor.getDocument();
    const doomed = editor.setLayout("logical-left");
    const destroyed = editor.destroy();
    const cancelled = await doomed.then(() => false, () => true);
    await destroyed;
    return { rejected, cancelled, readOnlySource, edited };
  });
  expect(outcome.rejected).toBe(true); expect(outcome.cancelled).toBe(true);
  expect(outcome.readOnlySource.root.children).toHaveLength(4);
  expect(outcome.edited.root.children).toHaveLength(5);
  await expect(page.locator("#first [data-quirekit-mind-map]")).toHaveCount(0);
});
