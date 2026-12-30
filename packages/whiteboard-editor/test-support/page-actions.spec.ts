import { expect, test } from "@playwright/test";

test("page actions open on the trigger, keep the keyboard out of a name field and restore focus", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const trigger = button("页面选项");
  await trigger.click();
  const menu = page.getByRole("menu", { name: "页面选项" });
  await expect(menu).toBeVisible({ timeout: 2500 });
  await expect(page.getByRole("textbox", { name: "页面名称" })).toHaveCount(0);
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  const menuBox = (await menu.boundingBox())!,
    anchor = (await trigger.boundingBox())!;
  expect(menuBox.width).toBeGreaterThanOrEqual(150);
  expect(menuBox.y + menuBox.height).toBeLessThanOrEqual(anchor.y);
  expect(menuBox.x).toBeLessThan(anchor.x);
  expect(menuBox.x + menuBox.width).toBeGreaterThan(anchor.x);
  const rows = menu.getByRole("menuitem");
  await expect(rows).toHaveCount(6);
  await expect(menu.getByRole("menuitem", { name: "笔迹回放" })).toBeEnabled();
  const left = await rows.evaluateAll((items) => items.map((item) => item.getBoundingClientRect().left));
  expect(Math.max(...left) - Math.min(...left)).toBeLessThan(1);
  await expect(menu.getByRole("menuitem", { name: "向左移动" })).toHaveCount(0);
  await expect(menu.getByRole("menuitem", { name: "向右移动" })).toHaveCount(0);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(menu).toBeVisible();
  await trigger.click();
  await expect(menu).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Home");
  await page.keyboard.press("Enter");
  const input = page.getByRole("textbox", { name: "页面名称" });
  await expect(input).toBeFocused();
  await input.fill("取消这次修改");
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await expect(button("页面总览")).toContainText("第 1 页");
  await expect(button("撤销")).toBeDisabled();
});

test("cancel returns to the same phone overview and deleting needs an explicit confirmation", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("页面总览").click();
  await button("新增页面").click();
  await button("页面总览").click();
  const search = page.getByRole("searchbox");
  await search.fill("第 2 页");
  await button("页面选项").click();
  await expect(page.getByRole("dialog", { name: "第 2 页" })).toBeVisible({ timeout: 2500 });
  await expect(page.getByRole("textbox", { name: "页面名称" })).toHaveCount(0);
  await button("取消").click();
  await expect(search).toHaveValue("第 2 页");
  await button("页面选项").click();
  await button("删除页面").click();
  const dialog = page.getByRole("dialog", { name: "删除页面" });
  await expect(dialog).toContainText("第 2 页");
  await dialog.getByRole("button", { name: "取消" }).click();
  await expect(search).toHaveValue("第 2 页");
  expect((await page.evaluate(() => window.whiteboardDemo!.getScene())).quirekitPages?.rest.length).toBe(1);
});

test("permission changes close a pending rename and allow presentation and page export", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "页面选项" });
  await trigger.click();
  await page.getByRole("menuitem", { name: "重命名" }).click();
  await page.getByRole("textbox", { name: "页面名称" }).fill("过期的改名");
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await trigger.click();
  await expect(page.getByRole("menuitem")).toHaveText(["笔迹回放", "开始演示", "导出本页"]);
  await page.mouse.click(350, 220);
  await expect(page.getByRole("menu")).toBeHidden();
  expect((await page.evaluate(() => window.whiteboardDemo!.getPage())).title).toBe("");
});

test("three tablet thumbnails stay clear of page actions and zoom controls", async ({ page }) => {
  await page.goto("/");
  const add = page.getByRole("button", { name: "新增页面" });
  await add.click();
  await add.click();
  await page.getByRole("button", { name: "展开页面" }).click();
  for (const width of [820, 768, 681, 1024]) {
    await page.setViewportSize({ width, height: 1024 });
    const strip = page.locator(".qk-board-pages");
    expect(await strip.locator(".qk-board-reel").evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
    const rect = (await strip.boundingBox())!;
    const zoom = (await page.locator(".qk-board-view").boundingBox())!;
    expect(rect.x + rect.width + 8).toBeLessThanOrEqual(zoom.x);
  }
});
