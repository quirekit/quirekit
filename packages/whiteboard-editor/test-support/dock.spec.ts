import { expect, test } from "@playwright/test";

test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });

test("one phone dock keeps page management and zoom available without competing with drawing", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const dock = page.locator(".qk-board-dock");
  await expect(dock).toBeVisible({ timeout: 3000 });
  await expect(page.locator(".qk-whiteboard-editor__footer")).toBeHidden();
  await expect(button("新增页面")).toBeHidden();
  await expect(button("页面选项")).toBeHidden();
  await expect(button("放大")).toBeHidden();
  await button("页面总览").tap();
  await expect(button("页面选项")).toBeVisible();
  await button("新增页面").tap();
  await expect(button("页面总览")).toContainText("2 / 2");
  const before = await page.evaluate(() => window.whiteboardDemo!.getScene());
  const zoom = button("缩放选项");
  await expect(zoom).toHaveText("100%");
  await zoom.tap();
  await button("放大").tap();
  await expect(zoom).toHaveText("125%");
  await button("缩小").tap();
  await expect(zoom).toHaveText("100%");
  await button("放大").tap();
  await button("重置缩放").tap();
  await expect(zoom).toHaveText("100%");
  await button("适应画布").tap();
  await expect(zoom).toHaveAttribute("aria-expanded", "false");
  await zoom.tap();
  await button("全部绘图工具").tap();
  await expect(button("放大")).toBeHidden();
  await button("激光笔").tap();
  await expect(dock.getByRole("radio", { name: "激光笔" })).toBeChecked();
  await dock.getByRole("radio", { name: "选择" }).tap();
  expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(before);
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  await expect(dock.getByRole("radio")).toHaveCount(0);
  await expect(button("全部绘图工具")).toBeHidden();
  await button("页面总览").tap();
  await expect(button("新增页面")).toBeHidden();
  await expect(button("页面选项")).toBeVisible();
  await button("关闭").tap();
  await zoom.tap();
  await expect(button("适应画布")).toBeVisible();
});

test("the compact tool strip never crops a control or needs a horizontal swipe", async ({ page }) => {
  await page.goto("/");
  const dock = page.locator(".qk-board-dock");
  await expect(dock).toBeVisible({ timeout: 3000 });
  for (const [width, height] of [[320,568], [360,780], [430,932], [568,320], [844,390]] as const) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => dock.evaluate(element => {
      const bounds = element.getBoundingClientRect();
      const buttons = Array.from(element.querySelectorAll("button")).filter(el => el.clientWidth);
      if (buttons.length < 5 || buttons.length > 7 || bounds.height > 60) return false;
      return buttons.every(el => {
        const rect = el.getBoundingClientRect();
        return rect.left >= bounds.left && rect.right <= bounds.right && rect.height >= 38 &&
          el.contains(document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2));
      });
    })).toBe(true);
  }
  await page.setViewportSize({ width: 1280, height: 850 });
  await expect(page.getByRole("button", { name: "新增页面" })).toBeVisible();
  await expect(page.getByRole("button", { name: "放大", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "缩放选项" })).toBeHidden();
});

test("phone header keeps history and actions reachable without floating rows", async ({page}) => {
  await page.goto("/");
  const header = page.locator(".qk-whiteboard-editor__header");
  const files = header.getByRole("button", { name:"文件", exact:true });
  await expect(page.locator(".qk-board-canvas")).toBeVisible();
  for (const width of [320, 390]) {
    await page.setViewportSize({ width, height: width === 320 ? 568 : 844 });
    await expect(page.locator(".qk-board-history")).toBeHidden();
    await expect(page.locator(".qk-board-more")).toBeHidden();
    await expect(header.getByRole("button", { name: "撤销", exact:true })).toBeDisabled();
    await expect(header.getByRole("button", { name: "重做", exact:true })).toBeDisabled();
    await expect.poll(() => header.evaluate(el => {
      const area = el.getBoundingClientRect();
      const targets = Array.from(el.querySelectorAll("button")).filter(button => button.clientWidth);
      return targets.length >= 6 && area.height <= 50 && el.scrollWidth <= el.clientWidth && targets.every(button => {
        const r = button.getBoundingClientRect();
        return r.width >= 38 && r.height >= 38 && r.left >= 0 && r.right <= area.right
          && button.contains(document.elementFromPoint(r.x + r.width/2, r.y + r.height/2));
      });
    })).toBe(true);
    await files.tap();
    for (const name of ["素材库","命令菜单","搜索","帮助"]) {
      await expect(page.getByRole("menuitem",{name,exact:true})).toBeInViewport({ratio:1});
    }
    await page.keyboard.press("Escape");
    await expect(files).toBeFocused();
  }
});
