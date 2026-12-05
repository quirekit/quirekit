import { toggleMindPreviewTheme } from "./preferences/testing";
import { expect, test } from "@playwright/test";
import { pickTopic } from "./topics";

test("annotations are created from the toolbar, edited from their selection and restored", async ({ page }, info) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("/"); const nodes = page.locator(".smm-node"); await expect(nodes).toHaveCount(14);
  const main = page.getByRole("toolbar", { name: "思维导图工具栏", exact: true });
  const selectPair = async () => {
    await pickTopic(page, "本周计划");
    await nodes.filter({ hasText: /^周工作总结$/ }).click({ modifiers: ["Shift"] });
  };
  await selectPair(); await main.getByRole("button", { name: "关联线", exact: true }).click();
  // The new relation is selected on the canvas; its panel edits the caption without an apply step.
  const selection = page.getByRole("toolbar", { name: "选中内容的操作", exact: true });
  await selection.getByRole("button", { name: "颜色与文字", exact: true }).click();
  const caption = page.getByRole("textbox", { name: "文字", exact: true });
  await caption.fill("执行与复盘"); await caption.press("Enter");
  await expect(page.locator('[data-qk-mind-annotation][data-kind="relation"]')).toContainText("执行与复盘");
  await selectPair(); await main.getByRole("button", { name: "概要", exact: true }).click();
  await selectPair(); await main.getByRole("button", { name: "外框", exact: true }).click();
  await expect(page.locator("[data-qk-mind-annotation]")).toHaveCount(3);
  await selection.getByRole("button", { name: "删除标注", exact: true }).click();
  await expect(page.locator("[data-qk-mind-annotation]")).toHaveCount(2);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(page.locator("[data-qk-mind-annotation]")).toHaveCount(3);
  await page.getByRole("button", { name: /保存到本机/ }).click();
  await expect(page.getByRole("button", { name: "已保存到本机", exact: true })).toBeVisible();
  await page.reload(); await expect(page.locator("[data-qk-mind-annotation]")).toHaveCount(3);
  await page.getByRole("button", { name: "视图", exact: true }).click(); await page.getByRole("menuitem", { name: "关联线、概要与外框…", exact: true }).click();
  await toggleMindPreviewTheme(page);
  await expect(page.getByRole("complementary", { name: "关联线、概要与外框" })).toHaveCSS("color", "rgb(232, 237, 244)");
  await page.getByRole("button", { name: "适应画布", exact: true }).click();
  await expect(page.locator("[data-icon-missing]")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("annotation-panel-dark.png") });
  expect(errors).toEqual([]);
});
