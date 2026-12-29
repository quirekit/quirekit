import { expect, test } from "@playwright/test";

test("find and replace runs from the keyboard, opens folded branches only while open and replaces in one undo step", async ({ page }, info) => {
  const failures: string[] = []; page.on("pageerror", error => failures.push(error.message));
  await page.goto("/");
  const nodes = page.locator(".smm-node"), canvas = page.locator("[data-quirekit-mind-map]");
  await expect(nodes).toHaveCount(14);
  await page.getByRole("button", { name: "视图", exact: true }).click();
  await page.getByRole("menuitem", { name: "全部折叠", exact: true }).click();
  await expect(nodes).toHaveCount(5);

  // Find: ⌘/Ctrl+F opens the floating bar, Enter commits and steps, Shift+Enter steps back.
  await canvas.focus();
  await page.keyboard.press("ControlOrMeta+f");
  const bar = page.getByRole("dialog", { name: "查找替换" });
  const query = bar.getByRole("textbox").first();
  await expect(query).toBeFocused();
  await page.keyboard.type("专注");
  await expect(bar).toContainText("按 Enter 开始查找");
  await page.keyboard.press("Enter");
  await expect(bar).toContainText("第 1 / 1 项");
  await expect(nodes).toHaveCount(8);
  await expect(page.locator(".smm-node").filter({ hasText: /^安排专注工作时间$/ })).toBeVisible();
  await query.fill("周");
  await page.keyboard.press("Enter");
  await expect(bar).toContainText("第 1 / 4 项");
  await page.keyboard.press("Enter");
  await expect(bar).toContainText("第 2 / 4 项");
  await page.keyboard.press("Shift+Enter");
  await expect(bar).toContainText("第 1 / 4 项");
  await page.screenshot({ path: info.outputPath("find-bar.png") });

  // Closing restores the folding the document had.
  await page.keyboard.press("Escape");
  await expect(bar).toBeHidden();
  await expect(nodes).toHaveCount(5);
  // The temporary expansion left no history: one undo reverts the collapse-all.
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(nodes).toHaveCount(14);
  await page.getByRole("button", { name: "重做", exact: true }).click();
  await expect(nodes).toHaveCount(5);

  // Replace all is one undo step and leaves unchecked scopes alone.
  await canvas.focus();
  await page.keyboard.press("ControlOrMeta+Shift+h");
  await expect(bar).toBeVisible();
  await query.fill("周");
  await page.keyboard.press("Enter");
  await bar.getByRole("textbox").nth(1).fill("週");
  await bar.getByRole("button", { name: "全部替换", exact: true }).click();
  await expect(bar).toContainText("已替换 4 处");
  await expect(nodes.filter({ hasText: /^週工作总结/ })).toHaveCount(1);
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  await expect(nodes.filter({ hasText: /^周工作总结/ })).toHaveCount(1);
  await expect(bar).toContainText("找到 4 个匹配项");
  expect(failures).toEqual([]);
});

test("find ignores IME composition and a narrow window keeps the bar on screen", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".smm-node")).toHaveCount(14);
  await page.setViewportSize({ width: 400, height: 760 });
  await page.locator("[data-quirekit-mind-map]").focus();
  await page.keyboard.press("ControlOrMeta+f");
  const bar = page.getByRole("dialog", { name: "查找替换" }), query = bar.getByRole("textbox").first();
  await expect(query).toBeFocused();
  await query.fill("周");
  await query.dispatchEvent("compositionstart");
  await query.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(bar).toContainText("按 Enter 开始查找");
  await query.dispatchEvent("compositionend");
  await page.keyboard.press("Enter");
  await expect(bar).toContainText("第 1 / 4 项");
  const box = (await bar.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(400);
});
