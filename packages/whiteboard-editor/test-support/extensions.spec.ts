import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async () => {
    const url = "/extension-case.ts";
    window.extensionCase = await (await import(/* @vite-ignore */ url)).mountCase();
  });
});

test("custom tool, shortcuts, toolbar and atomic chains share the live page", async ({ page }) => {
  await page.evaluate(() => window.extensionCase.editor.focus());
  await page.keyboard.press("k");
  expect(await page.evaluate(() => window.extensionCase.editor.commands.setTool("laser"))).toBe(false);
  await page.keyboard.press("u");
  await page.mouse.move(350, 245);
  await page.mouse.down();
  await page.mouse.move(520, 355, { steps: 5 });
  await page.mouse.up();
  const scene = () => page.evaluate(async () => (await window.extensionCase.editor.getScene()).elements);
  const [card] = await scene();
  expect(card?.customData).toMatchObject({ quirekitExtension: { name: "card", version: 1 } });
  await page.locator('[data-action="ext-push"]').click();
  expect((await scene())[0]?.x).toBe(Number(card!.x) + 10);
  await page.evaluate(() => window.extensionCase.editor.focus());
  await page.keyboard.press("j");
  expect(await scene()).toHaveLength(2);
  const before = await scene();
  expect(
    await page.evaluate((id) => {
      const e = window.extensionCase.editor;
      return [e.commands.foreign(id), e.commands.unsafe(), e.commands.moveSelection({ dx: Number.NaN, dy: 0 })];
    }, String(before[0]!.id))
  ).toEqual([false, false, false]);
  const checks = await page.evaluate(() => {
    const { editor: e, eventLog } = window.extensionCase;
    const ids = e.getSelectedIds!();
    const preview = e.can().chain().selectAll().groupSelection().offset(2).run();
    const failed = e.chain().selectAll().offset(50).invalid().run();
    const same = JSON.stringify(ids) === JSON.stringify(e.getSelectedIds!());
    const count = eventLog.length;
    const ok = e.chain().selectAll().groupSelection().offset(7).moveSelection({ dx: 3, dy: 0 }).run();
    return { preview, failed, same, ok, count, events: eventLog.length - count };
  });
  expect(checks).toEqual({ preview: true, failed: false, same: true, ok: true, count: 3, events: 1 });
  expect((await scene()).map((item) => item.x)).toEqual(before.map((item) => Number(item.x) + 10));
  expect(await page.evaluate(() => window.extensionCase.editor.commands.undo())).toBe(true);
  expect(await scene()).toEqual(before);
});

test("scoped task snapshots, stale results, import and teardown", async ({ page }) => {
  const result = await page.evaluate(async () => {
    const { editor: e, eventLog } = window.extensionCase;
    const empty = await e.tasks.inspect({ scope: "selection", prefix: "A" }).then(
      () => false,
      () => true
    );
    e.commands.insertElement("card", { start: { x: 0, y: 0 }, end: { x: 120, y: 40 } });
    e.commands.duplicateSelection();
    const inspect = await e.tasks.inspect({ scope: "selection", prefix: "A" });
    const save = await e.exportFile("json", { scope: "selection" });
    const pending = e.tasks.pending({ scope: "page" }).then(
      () => false,
      () => true
    );
    const changed = e.commands.offset(1);
    const stale = await pending;
    const loaded = await e.importFile("json", new File([save], "one.json"));
    const count = (await e.getScene()).elements.length;
    e.commands.undo();
    const restored = (await e.getScene()).elements.length;
    e.setReadOnly(true);
    const locked = e.commands.deleteSelection();
    e.setReadOnly(false);
    const cancelled = e.tasks.pending({ scope: "page" }).then(
      () => false,
      () => true
    );
    e.destroy();
    e.destroy();
    return {
      empty,
      inspect,
      changed,
      stale,
      loaded,
      count,
      restored,
      locked,
      cancelled: await cancelled,
      closed: eventLog.filter((value) => value === "closed").length,
      after: e.commands.selectAll()
    };
  });
  expect(result).toEqual({
    empty: true,
    inspect: { count: 1, prefix: "A", image: true },
    changed: true,
    stale: true,
    loaded: true,
    count: 1,
    restored: 2,
    locked: false,
    cancelled: true,
    closed: 1,
    after: false
  });
});

test("panel dismissal, picker teardown and scoped downloads share the workspace lifetime", async ({ page }) => {
  const pane = page.locator(".qk-board-extension");
  expect(await page.evaluate(() => window.extensionCase.editor.commands.openPanel("inspector"))).toBe(true);
  await expect(pane).toContainText("Card inspector");
  await page.evaluate(() => window.extensionCase.editor.focus());
  await page.keyboard.press("Escape");
  await expect(pane).toHaveCount(0);
  await page.evaluate(() => {
    const e = window.extensionCase.editor;
    e.commands.insertElement("card", { start: { x: 20, y: 10 }, end: { x: 75, y: 60 } });
    e.commands.duplicateSelection();
    e.focus();
  });
  await page.keyboard.press("Control+k");
  const download = page.waitForEvent("download");
  await page.locator(".qk-board-commands").getByRole("button", { name: "Export · 选区" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.json$/);
  const data = JSON.parse(await readFile(await file.path(), "utf8"));
  expect(data.elements).toHaveLength(1);
  const events = await page.evaluate(() => {
    const { editor: e, eventLog } = window.extensionCase;
    e.commands.openPanel("inspector");
    e.destroy();
    return eventLog.filter((x) => x === "panel disposed").length;
  });
  expect(events).toBe(2);
});

test("custom ink is editable and preserves pixels after reopening without the plugin", async ({ page }) => {
  expect(
    await page.evaluate(() => {
      const e = window.extensionCase.editor;
      return !e.commands.setBrush("pencil") && e.commands.setBrush("ribbon") && e.commands.setStrokeWidth(20);
    })
  ).toBe(true);
  await page.mouse.move(260, 300);
  await page.mouse.down();
  await page.mouse.move(600, 300, { steps: 7 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.extensionCase.eventLog)).toEqual(["strokeStart", "transaction", "strokeEnd"]);
  expect(
    await page.evaluate(async () => (await window.extensionCase.editor.getScene()).elements[0]?.customData)
  ).toMatchObject({ quirekitExtensionBrush: { id: "ribbon", version: 1 } });
  await page.evaluate(() => window.extensionCase.editor.commands.setTool("eraser"));
  await page.locator("select[aria-label='擦除方式']").selectOption({ label: "像素橡皮擦" });
  await page.mouse.move(430, 250);
  await page.mouse.down();
  await page.mouse.move(430, 350, { steps: 6 });
  await page.mouse.up();
  const samples = await page.evaluate(async () => {
    const { png, svg, saved } = await window.extensionCase.reopen();
    const pixels = [];
    for (const src of [png, svg]) {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      pixels.push(
        [0.25, 0.5, 0.75].map((fraction) => ctx.getImageData(canvas.width * fraction, canvas.height / 2, 1, 1).data[0]!)
      );
    }
    return { pixels, items: saved.elements.length };
  });
  expect(samples.items).toBe(2);
  for (const [a, b, c] of samples.pixels) {
    expect(a).toBeLessThan(100);
    expect(b).toBe(255);
    expect(c).toBeLessThan(100);
  }
});
