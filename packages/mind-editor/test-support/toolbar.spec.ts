import { toggleMindPreviewTheme } from "./preferences/testing";
import { expect, test, type Page } from "@playwright/test";

/** @param page - Isolated editor page. @param label - Accessible name of a toolbar button. @returns Completion of a real toolbar click. */
async function press(page: Page, label: string): Promise<void> {
  await page.getByRole("toolbar", { name: "思维导图工具栏", exact: true }).getByRole("button", { name: label, exact: true }).click();
}

test("content buttons preserve field drafts, native focus and the actual image picker", async ({ page }, info) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await page.goto("/"); await expect(page.locator(".smm-node")).toHaveCount(14);
  await page.locator(".smm-node").filter({ hasText: /^本周计划$/ }).click();
  await press(page, "备注…");
  const note = page.getByRole("textbox", { name: "主题备注", exact: true });
  await expect(note).toBeFocused(); await note.fill("菜单直达的草稿");
  await press(page, "链接…");
  const link = page.getByRole("textbox", { name: "主题链接", exact: true });
  await expect(link).toBeFocused(); await expect(note).toHaveValue("菜单直达的草稿");
  await link.fill("https://example.com/plan");
  await press(page, "优先级…");
  const priority = page.getByRole("combobox", { name: "优先级标记", exact: true });
  await expect(priority).toBeFocused();
  await priority.click(); await page.getByRole("option", { name: "优先级 1", exact: true }).click();
  await page.getByRole("button", { name: "应用主题内容", exact: true }).click();
  const picker = page.waitForEvent("filechooser");
  await press(page, "图片…");
  await (await picker).setFiles({ name: "mark.png", mimeType: "image/png", buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==", "base64") });
  await expect(page.locator(".smm-node image")).toHaveCount(1);
  await expect(note).toHaveValue("菜单直达的草稿");
  await page.getByRole("button", { name: "关闭主题内容", exact: true }).click();
  await expect(page.locator("[data-quirekit-mind-map]")).toBeFocused();
  await press(page, "更多主题");
  await expect(page.getByRole("menuitem", { name: "插入父主题" }).locator("kbd")).toBeVisible();
  await expect(page.locator("[data-icon-missing]")).toHaveCount(0);
  await page.screenshot({ path: info.outputPath("insert-menu.png") });
  expect(errors).toEqual([]);
});

test("relationship button creates the selected relationship once and editing its caption remains undoable", async ({ page }) => {
  await page.goto("/"); const nodes = page.locator(".smm-node"); await expect(nodes).toHaveCount(14);
  await nodes.filter({ hasText: /^本周计划$/ }).click();
  await expect(page.getByRole("toolbar", { name: "思维导图工具栏", exact: true }).getByRole("button", { name: "关联线", exact: true })).toBeDisabled();
  await nodes.filter({ hasText: /^周工作总结$/ }).click({ modifiers: ["Shift"] });
  await press(page, "关联线");
  await expect(page.locator('[data-qk-mind-annotation][data-kind="relation"]')).toHaveCount(1);
  await page.getByRole("toolbar", { name: "选中内容的操作", exact: true }).getByRole("button", { name: "颜色与文字", exact: true }).click();
  const caption = page.getByRole("textbox", { name: "文字", exact: true });
  await expect(caption).toHaveValue("关联线"); await caption.fill("计划与复盘"); await caption.press("Enter");
  await expect(page.locator("[data-qk-mind-annotation]")).toContainText("计划与复盘");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(page.locator("[data-qk-mind-annotation]")).toContainText("关联线");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(page.locator("[data-qk-mind-annotation]")).toHaveCount(0);
  await press(page, "外框");
  await expect(page.locator('[data-qk-mind-annotation][data-kind="boundary"]')).toHaveCount(1);
});

test("stable groups and panel toggles stay reachable through narrow dark overflow", async ({ page }, info) => {
  await page.goto("/"); await expect(page.locator(".smm-node")).toHaveCount(14);
  const format = page.getByRole("button", { name: "主题格式", exact: true });
  await format.click(); await expect(format).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "关闭主题格式", exact: true }).click();
  await expect(format).toHaveAttribute("aria-pressed", "false");
  await page.setViewportSize({ width: 680, height: 650 });
  await toggleMindPreviewTheme(page);
  await expect(page.getByRole("button", { name: "新增子主题", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "新增同级主题", exact: true })).toBeVisible();
  const more = page.getByRole("button", { name: "更多", exact: true });
  await more.click();
  await page.getByRole("button", { name: "布局", exact: true }).click();
  await expect(page.getByRole("menuitemradio", { name: "思维导图", exact: true })).toBeVisible();
  await page.getByRole("menuitemradio", { name: "逻辑图（向左）", exact: true }).click();
  await page.keyboard.press("Escape");
  await more.click(); await page.getByRole("button", { name: "查找与大纲", exact: true }).click();
  await expect(page.getByRole("textbox", { name: "查找主题", exact: true })).toBeFocused();
  await expect(page.getByRole("dialog", { name: "更多", exact: true })).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(680);
  await page.screenshot({ path: info.outputPath("toolbar-narrow-dark.png") });
});
