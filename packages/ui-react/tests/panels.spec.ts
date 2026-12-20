import { expect, test, type Locator } from "@playwright/test";

/** @param panel - Open task with its own scroll surface. */
async function checkSurface(panel: Locator) {
  await expect(panel).toBeVisible();
  await expect(panel.locator("header")).toHaveCSS("border-bottom-width", "0px");
  await expect(panel.locator("header")).toHaveCSS("font-family", /system-ui|sans-serif/i);
  const footer = panel.locator("footer");
  if (await footer.count()) await expect(footer).toHaveCSS("border-top-width", "0px");
}

/** @param control - Visible, named target, including its actual interactive area. */
async function checkTarget(control: Locator) {
  await expect(control).toBeVisible();
  await expect.poll(() => control.evaluate(el => {
    const { x, y, width, height } = el.getBoundingClientRect();
    const hit = (dx: number, dy: number) => el.contains(document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy));
    return width >= 44 && hit(-21, 0) && hit(21, 0) && hit(0, -21) && hit(0, 21);
  })).toBe(true);
}

for (const host of ["#react", "#vue"]) {
  test(host + " pointer users can browse a compact menu and dismiss it by keyboard", async ({ page }) => {
    await page.goto("/layers.html");
    const trigger = page.locator(host).getByRole("button", { name: "Actions" });
    await trigger.press("ArrowDown");
    const menu = page.locator("[data-qk-menu-content]");
    await expect(menu).toBeFocused();
    await expect(menu).toHaveCSS("border-top-width", "0px");
    await expect(menu).not.toHaveCSS("box-shadow", "none");
    const more = menu.getByText("More", { exact: true }).locator("..");
    await expect(more).toHaveCSS("height", "32px");
    await expect(more).toHaveAttribute("data-highlighted", "");
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test(host + " an anchored desktop picker keeps options and actions in view", async ({ page }) => {
    await page.goto("/tasks.html");
    const trigger = page.locator(host).getByRole("button", { name: "Pick" });
    await trigger.click();
    const panel = page.getByRole("dialog");
    await checkSurface(panel);
    await expect(panel).toHaveClass(/qk-popover__content/);
    await expect(panel).toHaveCSS("width", "384px");
    await expect(panel.getByRole("option", { name: "Red" })).toBeInViewport();
    await expect(panel.getByRole("option", { name: "Red" })).toHaveCSS("min-height", "36px");
    await expect(panel.getByRole("button", { name: "Confirm" })).toBeInViewport();
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test(host + " a desktop action directory uses the command width and restores the keyboard trigger", async ({ page }) => {
    await page.goto("/layers.html");
    const trigger = page.locator(host).getByRole("button", { name: "Directory" });
    await trigger.press("Enter");
    const menu = page.getByRole("menu", { name: "文档命令" });
    await expect(menu).toBeFocused();
    await expect(menu).toHaveCSS("width", "352px");
    await page.keyboard.press("ArrowDown");
    await expect(menu.locator("[role=menuitem][data-highlighted]")).toHaveCount(1);
    await page.keyboard.press("Escape");
    await expect(trigger).toBeFocused();
  });

  test.describe(host, () => {
    test.use({ viewport: { width: 390, height: 764 }, hasTouch: true });

    test("one pinned exit dismisses commands without running one, even after scrolling", async ({ page }) => {
      await page.goto("/layers.html");
      const area = page.locator(host);
      const trigger = area.getByRole("button", { name: "Share", exact: true });
      await trigger.click();
      const panel = page.getByRole("dialog");
      await checkSurface(panel);
      const cancel = panel.getByRole("button", { name: "取消" });
      await expect(panel.locator("header")).toContainText("取消");
      await expect(panel.locator("footer")).toHaveCount(0);
      await checkTarget(cancel);
      await expect(cancel).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await page.setViewportSize({ width: 568, height: 280 });
      const body = panel.locator(".qk-drawer__body");
      await expect.poll(() => body.evaluate(n => n.scrollHeight > n.clientHeight)).toBe(true);
      const top = await cancel.evaluate(el => el.getBoundingClientRect().top);
      await body.evaluate(n => { n.scrollTop = n.scrollHeight; });
      await expect(panel.getByText("移除快捷方式")).toBeInViewport();
      expect(await cancel.evaluate(el => el.getBoundingClientRect().top)).toBeCloseTo(top);
      await cancel.tap();
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(area.locator("output")).toBeEmpty();
    });

    test("directory distinguishes Back from Cancel and restores its opener", async ({ page }) => {
      await page.goto("/layers.html");
      const area = page.locator(host);
      const trigger = area.getByText("Directory");
      await trigger.tap();
      const panel = page.getByRole("dialog");
      await checkSurface(panel);
      await expect(panel.getByRole("button", { name: "关闭" })).toHaveCount(0);
      await expect(panel.locator("footer")).toHaveCount(0);
      const search = panel.getByRole("searchbox");
      await checkTarget(panel.locator(".qk-input"));
      await search.fill("导出");
      await expect(panel.getByText("创建副本")).toHaveCount(0);
      await panel.getByText("导出", { exact: true }).tap();
      await expect(panel.getByText("PDF", { exact: true })).toBeVisible();
      const back = panel.getByRole("button", { name: "返回" });
      await expect(back).toHaveText("");
      await expect(back.locator('[data-icon-name="chevronLeft"] svg')).toBeVisible();
      await checkTarget(back);
      await back.tap();
      await expect(search).toHaveValue("导出");
      await search.clear();
      await expect(panel.getByText("创建副本")).toBeVisible();
      const cancel = panel.locator("header").getByRole("button", { name: "取消" });
      await checkTarget(cancel);
      await expect(cancel).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await cancel.tap();
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(area.locator("output")).toHaveText("cancel");
    });

    test("a value picker keeps cancel and commit together with full hit areas", async ({ page }) => {
      await page.goto("/tasks.html");
      const area = page.locator(host);
      await area.getByText("Pick", { exact: true }).tap();
      const panel = page.getByRole("dialog");
      await checkSurface(panel);
      const cancel = panel.locator("footer").getByRole("button", { name: "取消" });
      await checkTarget(cancel);
      await expect(cancel).not.toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await checkTarget(panel.getByRole("button", { name: "Confirm" }));
      await checkTarget(panel.getByRole("option", { name: "Red" }));
      await cancel.tap();
      await expect(panel).toBeHidden();
      await expect(area.locator("output")).toContainText("cancelled-cancel");
    });
  });
}
