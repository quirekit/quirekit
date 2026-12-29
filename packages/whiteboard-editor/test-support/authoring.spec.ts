import { expect, test } from "@playwright/test";
import { exportWhiteboard, pageProperties } from "./helpers";

test("layers move whole notes one at a time and boundaries do not consume undo", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  // Layer ordering needs intentional overlap. A click now finds free space.
  const bounds = (await page.locator(".qk-board-canvas").boundingBox())!;
  for (const name of ["便签", "薄荷绿便签", "蜜桃橙便签"]) {
    await button("素材库").click();
    await button("插入" + name).hover();
    await page.mouse.down();
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2, { steps: 8 });
    await page.mouse.up();
  }
  const order = () =>
    page.evaluate(() =>
      window
        .whiteboardDemo!.captureDraft()
        ?.elements.filter(e => e.type === "text")
        .map(e => e.text)
    );
  const pixel = () =>
    page.locator(".qk-board-canvas").evaluate(el => {
      const ctx = (el as HTMLCanvasElement).getContext("2d")!;
      return [...ctx.getImageData(ctx.canvas.width / 2 + 62, ctx.canvas.height / 2 + 36, 1, 1).data];
    });
  const layers = (name: string) => page.getByRole("menuitem", {name:new RegExp(name)});
  await button("更多选区操作").click();
  await expect(layers("移到顶层")).toBeDisabled();
  await layers("下移一层").click();
  expect(await order()).toEqual(["想法", "小提醒", "别忘了"]);
  const mint = (await exportWhiteboard(page)).elements.at(-3);
  expect(mint).toMatchObject({ backgroundColor: "#bfead9" });
  // The translucent selection tint is still painted over the paper below it.
  await expect
    .poll(async () => {
      const rgba = await pixel();
      return Math.max(...[191, 234, 217].map((v, i) => Math.abs(rgba[i]! - (v * 237 + [66, 121, 238][i]! * 18) / 255)));
    })
    .toBeLessThan(2);
  await page.keyboard.press("[");
  await button("更多选区操作").click();
  await expect(layers("移到底层")).toBeDisabled();
  await page.keyboard.press("Escape");
  await page.locator(".qk-board").focus();
  await page.keyboard.press("[");
  await button("撤销").click();
  expect(await order()).toEqual(["想法", "小提醒", "别忘了"]);
  const canvas = page.locator(".qk-board-canvas");
  await canvas.click({ button: "right" });
  const menu = page.getByRole("menu", { name: "选区操作" });
  for (const [label, icon] of [
    ["移到顶层", "chevrons-up"],
    ["上移一层", "arrow-up"],
    ["下移一层", "arrow-down"],
    ["移到底层", "chevrons-down"]
  ]) {
    await expect(menu.getByRole("menuitem", { name: new RegExp(label!) }).locator("svg.lucide-" + icon)).toHaveCount(1);
  }
  await menu.getByRole("menuitem", { name: /移到底层/ }).click();
  expect(await order()).toEqual(["别忘了", "想法", "小提醒"]);
  await button("更多选区操作").click();
  await layers("移到顶层").click();
  expect(await order()).toEqual(["想法", "小提醒", "别忘了"]);
});

test("narrow selection actions and cross-page search remain reachable without hidden buttons", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("文件").click();
  await page.getByRole("menuitem", { name: "素材库", exact: true }).click();
  await button("插入薄荷绿便签").click();
  const more = button("更多选区操作");
  await pageProperties(page, "next");
  await expect(more).toBeInViewport({ ratio: 1 });
  await page.locator(".qk-board-canvas").click({ button: "right" });
  await expect(page.getByRole("menu", { name: "选区操作" })).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("Escape");
  await more.click();
  await page.getByRole("menuitem", { name: /创建副本/ }).click();
  await button("页面总览").click();
  await button("新增页面").click();
  const saved = await page.evaluate(() => window.whiteboardDemo!.getScene());
  await button("文件").click();
  await page.getByRole("menuitem", { name: "搜索", exact: true }).click();
  const search = page.locator(".qk-board-find input");
  await search.fill("不存在的字");
  await expect(page.locator(".qk-board-results")).toContainText("没有找到");
  await search.fill("别忘了");
  await expect(page.locator(".qk-board-results button")).toHaveCount(2);
  await search.press("Enter");
  await expect(button("页面总览")).toContainText("1 / 2");
  await pageProperties(page, "next");
  await expect(more).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(saved);
  await more.click();
  await page.getByRole("menuitem", { name: /删除/ }).click();
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(3);
});

test("a short phone exposes all tools with labels and reveals the chosen one", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  const picker = page.getByRole("button", { name: "全部绘图工具" });
  await expect(picker).toBeInViewport({ ratio: 1, timeout: 4500 });
  await picker.click();
  await page.locator(".qk-board-palette").getByRole("button", { name: "箭头", exact: true }).click();
  const arrow = page.getByRole("radio", { name: "箭头", exact: true });
  await expect(arrow).toBeChecked();
  await expect(arrow).toBeInViewport({ ratio: 1 });
  await page.keyboard.press("v");
  await expect(page.getByRole("radio", { name: "选择", exact: true })).toBeInViewport({ ratio: 1 });
  await page.setViewportSize({ width: 1440, height: 960 });
  await expect(picker).toBeHidden();
});

test.describe("compact touch menu", () => {
  test.use({ isMobile: true, hasTouch: true, viewport: { width: 320, height: 568 } });

  test("releasing a hold over the floating menu never activates a row", async ({ page }) => {
    await page.goto("/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("文件").tap();
    await page.getByRole("menuitem", { name: "素材库", exact: true }).tap();
    await button("插入薄荷绿便签").tap();
    const canvas = page.locator(".qk-board-canvas");
    const box = (await canvas.boundingBox())!;
    const x = box.x + box.width * 0.4,
      y = box.y + box.height * 0.42;
    const menu = page.getByRole("menu", { name: "选区操作" });
    const client = await page.context().newCDPSession(page);
    try {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      await expect(menu).toBeInViewport({ ratio: 1 });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await menu.getByRole("menuitem", { name: "创建副本" }).tap({ timeout: 2500 });
      await expect(menu).toHaveCount(0);
      expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toHaveLength(6);
    } finally {
      await client.detach();
    }
  });
});
