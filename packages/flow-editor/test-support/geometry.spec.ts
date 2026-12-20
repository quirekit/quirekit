import { openFlowObject } from "./toolbar";
import { expect, test, type Page } from "@playwright/test";
import "./types";
/** @param page - Private instance. @returns Completion of mixed geometry setup. */
async function setup(page: Page): Promise<void> {
  await page.goto("/"); await expect(page.getByRole("button", { name: "文件", exact: true })).toBeEnabled();
  await page.evaluate(() => { const e = window.flowFixture.editor(); e.replaceDocument({ format: "quirekit-flowchart", version: 1, revision: 0, nodes: [
    { id: "a", shape: "note", x: 100, y: 100, width: 160, height: 100, text: "草稿", style: {} },
    { id: "b", shape: "process", x: 400, y: 100, width: 200, height: 100, text: "发布", style: {} },
  ], edges: [] }); e.select(["a", "b"]); e.fit(); });
}
test("mixed geometry keeps the panel open across field changes and supports undo and reopen", async ({ page }, info) => {
  await setup(page); const before = await page.evaluate(() => window.flowFixture.editor().getDocument());
  await openFlowObject(page, "geometry");
  const panel = page.getByRole("group", { name: "位置与尺寸" }); await expect(panel).toBeVisible();
  await expect(panel.getByRole("spinbutton", { name: "宽度", exact: true })).toHaveValue("");
  await panel.getByRole("spinbutton", { name: "宽度", exact: true }).fill("210.5");
  const angle = panel.getByRole("spinbutton", { name: "旋转角度", exact: true });
  await angle.focus();
  await expect(angle).toBeFocused();
  const resized = await page.evaluate(() => window.flowFixture.editor().getDocument());
  expect(resized.nodes.every(node => node.width === 210.5)).toBe(true);
  await angle.fill("30");
  await angle.press("Enter");
  await expect(angle).toBeFocused();
  await page.screenshot({ path: info.outputPath("geometry-light.png") });
  await page.keyboard.press("Escape"); await expect(panel).toBeHidden();
  const after = await page.evaluate(() => window.flowFixture.editor().getDocument());
  expect(after.nodes.map(n => n.x)).toEqual([100, 400]); expect(after.nodes.every(n => n.width === 210.5 && n.rotation === 30)).toBe(true);
  await page.getByRole("button", { name: "撤销", exact: true }).click(); expect(await page.evaluate(() => window.flowFixture.editor().getDocument())).toEqual(resized);
  await page.getByRole("button", { name: "撤销", exact: true }).click(); expect(await page.evaluate(() => window.flowFixture.editor().getDocument())).toEqual(before);
  await page.getByRole("button", { name: "重做", exact: true }).click();
  await page.getByRole("button", { name: "重做", exact: true }).click();
  await page.getByRole("button", { name: "保存到本机" }).click(); await page.reload(); await expect(page.getByRole("button", { name: "文件", exact: true })).toBeEnabled();
  expect((await page.evaluate(() => window.flowFixture.editor().getDocument())).nodes).toEqual(after.nodes);
});
test("the properties tab opens; empty values, stale selection and permission cannot write", async ({ page }, info) => {
  await setup(page); await openFlowObject(page, "geometry");
  const panel = page.getByRole("group", { name: "位置与尺寸" }); await expect(panel).toBeVisible();
  await panel.getByRole("spinbutton", { name: "高度", exact: true }).fill(""); await panel.getByRole("spinbutton", { name: "高度", exact: true }).press("Enter");
  expect(await page.evaluate(() => window.flowFixture.editor().getGeometry().values.height)).toBe(100);
  const result = await page.evaluate(() => {
    const e = window.flowFixture.editor(), expected = e.getGeometry(); e.select(["a"]);
    try { e.setGeometry({ x: 50 }, expected); return "unexpected"; } catch (error) { return String(error); }
  }); expect(result).toContain("重新打开"); await expect(panel).toBeHidden();
  await page.setViewportSize({ width: 620, height: 820 }); await page.getByRole("button", { name: "切换明暗主题" }).click();
  await openFlowObject(page, "geometry"); await expect(panel).toBeVisible();
  await page.screenshot({ path: info.outputPath("geometry-dark-narrow.png") });
  const box = (await panel.boundingBox())!; expect(box.x).toBeGreaterThanOrEqual(0); expect(box.x + box.width).toBeLessThanOrEqual(620);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "切换只读" }).click(); await expect(page.getByRole("button", { name: "图形属性", exact: true })).toBeDisabled();
});
