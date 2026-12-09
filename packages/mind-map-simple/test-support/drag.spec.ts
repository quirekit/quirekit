import { expect, test } from "./browser";
import type {} from "./types";

test("small consecutive free-topic moves commit even inside their previous bounds", async ({ page }) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(async () => {
    const h = window.mindMapHarness;
    await h.mount(5, "first", { document: { ...h.document(5), version: 2, floatingTopics: [{
      root: { id: "free", text: "自由主题", collapsed: false, children: [] },
      position: { x: 0, y: 420 }, side: "right",
    }] } });
    h.editors[0]!.setZoom(1);
  });
  const free = page.locator("#first .smm-node").filter({ hasText: /^自由主题$/ });
  for (const dx of [12, -12, 80, -80]) {
    const before = await page.evaluate(() => window.mindMapHarness.editors[0]!.getDocument());
    const box = (await free.locator("text").boundingBox())!;
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    await page.mouse.move(x, y); await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 4 }); await page.mouse.up();
    await expect(page.locator("[data-mind-gesture]")).toHaveCount(0);
    await expect.poll(() => page.evaluate(async () => (await window.mindMapHarness.editors[0]!.getDocument()).floatingTopics![0]!.position.x))
      .toBeCloseTo(before.floatingTopics![0]!.position.x + dx, 0);
  }
  expect(await page.evaluate(() => window.mindMapHarness.errors)).toEqual([]);
});

test("selection containing the main root pans together when dragged from a selected branch", async ({ page }, info) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(() => window.mindMapHarness.mount(5));
  const nodes = page.locator("#first .smm-node");
  const root = nodes.filter({ hasText: /^时间管理$/ });
  await root.click();
  for (const index of [1, 2, 3, 4]) await nodes.filter({ hasText: `主题 ${index} · 本周计划` }).click({ modifiers: ["Shift"] });
  expect(await page.evaluate(() => window.mindMapHarness.editors[0]!.getState().selectedCount)).toBe(5);
  const before = await page.evaluate(async () => ({ source: await window.mindMapHarness.editors[0]!.getDocument(),
    state: window.mindMapHarness.editors[0]!.getState() }));
  const rootBox = (await root.locator("text").boundingBox())!;
  const branch = (await nodes.filter({ hasText: /^主题 1 · 本周计划$/ }).locator("text").boundingBox())!;
  await page.mouse.move(branch.x + branch.width / 2, branch.y + branch.height / 2); await page.mouse.down();
  await page.mouse.move(branch.x + branch.width / 2, branch.y + branch.height / 2 + 90, { steps: 6 });
  expect((await root.locator("text").boundingBox())!.y - rootBox.y).toBeCloseTo(90, 0);
  await page.screenshot({ path: info.outputPath("whole-selection-pan.png") });
  await page.mouse.up();
  expect(await page.evaluate(() => window.mindMapHarness.editors[0]!.getDocument())).toEqual(before.source);
  expect(await page.evaluate(() => window.mindMapHarness.notifications[0])).toBe(0);
  expect(await page.evaluate(() => window.mindMapHarness.editors[0]!.getState().selectedCount)).toBe(5);
});

test("clicking blank space after inline editing clears selection without restoring its border", async ({ page }) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(() => window.mindMapHarness.mount(5));
  await page.locator("#first .smm-node").filter({ hasText: /^时间管理$/ }).dblclick();
  await expect(page.locator('#first [contenteditable="true"]:not([data-qk-mind-typing])')).toBeVisible();
  const surface = (await page.locator("#first").boundingBox())!;
  await page.evaluate(() => window.mindMapHarness.trace.start());
  await page.mouse.click(surface.x + 12, surface.y + 12);
  await expect(page.locator('#first [contenteditable="true"]:not([data-qk-mind-typing])')).toBeHidden();
  await page.waitForFunction(() => {
    const events = window.mindMapHarness.trace.read().events, start = events.findIndex(event => event.name === "node_tree_render_start");
    return start >= 0 && events.slice(start + 1).some(event => event.name === "node_tree_render_end");
  });
  expect(await page.evaluate(() => window.mindMapHarness.editors[0]!.getState().selectedCount)).toBe(0);
  expect(await page.evaluate(() => window.mindMapHarness.trace.read().selectionCounts)).toEqual([0]);
});

test("a topic released near another topic's child side attaches to it without landing on it", async ({ page }, info) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(() => { window.mindMapHarness.mount(8); });
  await page.waitForFunction(() => window.mindMapHarness.editors.length === 1);
  await page.evaluate(() => window.mindMapHarness.editors[0]!.setZoom(1));
  const nodes = page.locator("#first .smm-node");
  const box = async (text: string) => (await nodes.filter({ hasText: new RegExp(`^${text}$`) }).boundingBox())!;
  /** @param text - Dragged topic. @param x - Release x. @param y - Release y. */
  async function drag(text: string, x: number, y: number, shot?: string): Promise<void> {
    const from = await box(text);
    await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2); await page.mouse.down();
    await page.mouse.move(x, y, { steps: 8 });
    if (shot) {
      await expect(page.locator("[data-mind-drop-connector]")).toBeVisible();
      await page.screenshot({ path: info.outputPath(shot) });
    }
    await page.mouse.up();
    await expect(page.locator("[data-mind-gesture]")).toHaveCount(0);
  }
  /** @param id - Topic. @returns Parent id and side. */
  const placed = (id: string) => page.evaluate(async (target) => {
    type Topic = { readonly id: string; readonly side?: string | undefined; readonly children: readonly Topic[] };
    const visit = (node: Topic, parent: string | null): { parent: string | null; side: string | null; index: number } | undefined => {
      for (const [index, child] of node.children.entries()) {
        if (child.id === target) return { parent: node.id, side: child.side ?? null, index };
        const found = visit(child, node.id); if (found) return found;
      }
      return parent === null && node.id === target ? { parent, side: null, index: 0 } : undefined;
    };
    const source = await window.mindMapHarness.editors[0]!.getDocument();
    return visit(source.root, null) ?? source.floatingTopics?.map(topic => visit(topic.root, null)).find(Boolean);
  }, id);
  // Between a parent and its child column, level with a gap: lands between those children.
  const parent = await box("主题 1 · 本周计划"), upper = await box("主题 5 · 本周计划"), lower = await box("主题 6 · 本周计划");
  await drag("主题 4 · 本周计划", (parent.x + parent.width + upper.x) / 2, (upper.y + upper.height + lower.y) / 2);
  await expect.poll(() => placed("n4")).toMatchObject({ parent: "n1", index: 1 });
  // Right of the main root, in empty space: becomes a right-side main topic.
  let root = await box("时间管理");
  await drag("主题 5 · 本周计划", root.x + root.width + 36, root.y + root.height + 20, "near-root.png");
  await expect.poll(() => placed("n5")).toMatchObject({ parent: "n0", side: "right" });
  // Left of the main root: the pointer's half chooses the side.
  root = await box("时间管理");
  await drag("主题 6 · 本周计划", root.x - 36, root.y + root.height / 2);
  await expect.poll(() => placed("n6")).toMatchObject({ parent: "n0", side: "left" });
  // Beyond a childless topic's right edge: becomes its child.
  const target = await box("主题 3 · 本周计划");
  await drag("主题 7 · 本周计划", target.x + target.width + 50, target.y + target.height / 2 + 14);
  await expect.poll(() => placed("n7")).toMatchObject({ parent: "n3", side: null });
  expect(await page.evaluate(() => window.mindMapHarness.errors)).toEqual([]);
});

test("a free topic released near a topic attaches to it and otherwise keeps moving freely", async ({ page }) => {
  await page.goto("/"); await page.waitForFunction(() => Boolean(window.mindMapHarness));
  await page.evaluate(async () => {
    const h = window.mindMapHarness;
    await h.mount(5, "first", { document: { ...h.document(5), version: 2, floatingTopics: [{
      root: { id: "free", text: "自由主题", collapsed: false, children: [] }, position: { x: 0, y: 260 }, side: "right",
    }] } });
    h.editors[0]!.setZoom(1);
  });
  const nodes = page.locator("#first .smm-node");
  const free = (await nodes.filter({ hasText: /^自由主题$/ }).boundingBox())!, target = (await nodes.filter({ hasText: /^主题 3 · 本周计划$/ }).boundingBox())!;
  await page.mouse.move(free.x + free.width / 2, free.y + free.height / 2); await page.mouse.down();
  await page.mouse.move(target.x + target.width + 40, target.y + target.height / 2, { steps: 8 }); await page.mouse.up();
  await expect.poll(() => page.evaluate(async () => {
    const source = await window.mindMapHarness.editors[0]!.getDocument();
    return { free: source.floatingTopics?.length ?? 0, child: source.root.children.find(topic => topic.id === "n3")?.children.map(topic => topic.id) };
  })).toEqual({ free: 0, child: ["free"] });
  expect(await page.evaluate(() => window.mindMapHarness.errors)).toEqual([]);
});
