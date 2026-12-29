import { expect, test } from "@playwright/test";

for (const host of ["#react", "#vue"]) {
  test.describe(host, () => {
    test.beforeEach(async ({ page }) => {
      await page.goto("/layers.html");
      await expect(page.locator(host).getByText("Actions")).toBeVisible();
    });

    test("custom overlay hosts restore nested overrides without changing adjacent menus", async ({ page }) => {
      const area = page.locator(host);
      const touch = area.getByRole("button", { name: "Touch menu" });
      const target = area.locator("[data-local-overlay]");
      await touch.click();
      const row = target.getByRole("menuitem", { name: "Rename" });
      await expect(row).toHaveCSS("height", "44px");
      await expect(row).toHaveCSS("--qk-type-body-font-size", "15px");
      await target.getByRole("menuitem", { name: "More" }).hover();
      await expect(page.locator("[data-qk-submenu-content]").getByRole("menuitem", { name: "Copy" })).toHaveCSS("height", "44px");
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await area.getByRole("button", { name: "Actions" }).click();
      await expect(page.getByRole("menuitem", { name: "Rename" })).toHaveCSS("height", "32px");
    });

    test("portalled menus and selects use the same scrollbars and respect reduced motion", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      const area = page.locator(host);
      await area.getByRole("button", { name: "Actions" }).click();
      const menu = page.locator("[data-qk-menu-content]");
      await expect(menu).toHaveCSS("animation-name", "qk-popup-enter");
      await expect(menu.locator("kbd [aria-hidden=true]")).toHaveText("⌘X");
      const scroll = await menu.evaluate(element => {
        element.style.maxHeight = "46px";
        element.scrollTop = 24;
        return { width: getComputedStyle(element, "::-webkit-scrollbar").width, moved: element.scrollTop > 0 };
      });
      expect(scroll).toEqual({ width: "8px", moved: true });
      await page.keyboard.press("Escape");
      const format = area.locator(".qk-select__trigger");
      await format.click();
      const list = page.locator(".qk-select__content:visible");
      await expect(list).toHaveCSS("animation-name", "qk-popup-enter");
      await page.keyboard.press("Escape");
      await page.emulateMedia({ reducedMotion: "reduce" });
      await format.click();
      await expect(list).toHaveCSS("animation-name", "none");
      await page.keyboard.press("Escape");
    });

    test("sweeping from a submenu to a leaf releases the old highlight immediately", async ({ page }) => {
      await page.locator(host).getByRole("button", { name: "Actions" }).click();
      const parent = page.locator("[data-qk-menu-content]");
      const more = parent.getByRole("menuitem", { name: "More" });
      const rename = parent.getByRole("menuitem", { name: "Rename" });
      const panel = page.locator("[data-qk-submenu-content]");
      await more.hover();
      await expect(panel).toBeVisible();
      await rename.hover();
      await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      expect(await parent.locator("[role=menuitem][data-highlighted]").evaluateAll(rows => rows.map(row => row.textContent?.trim()))).toEqual(["Rename"]);
      expect(await panel.isVisible()).toBe(false);
      await more.hover();
      await rename.hover();
      // Allow a previously queued trigger to fire before checking that it stayed closed.
      await page.waitForTimeout(240);
      await expect(panel).toBeHidden();
      await expect(rename).toHaveAttribute("data-highlighted", "");
    });

    test("a phone opens one bottom color picker and keeps a named path back to presets", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      const trigger = page.locator(host).getByRole("button", { name: "Fill color" });
      await trigger.click();
      const panel = page.getByRole("dialog", { name: "Fill color" });
      const more = panel.getByRole("button", { name: "更多颜色" });
      const back = panel.getByRole("button", { name: "返回快捷颜色" });
      for (const detail of [false, true]) {
        if (detail) await more.click();
        await expect(detail ? back : more).toBeVisible();
        await expect(page.getByRole("dialog")).toHaveCount(1);
        await expect.poll(() => panel.evaluate(el => {
          const rect = el.getBoundingClientRect();
          return [rect.left, rect.width, Math.round(rect.bottom), el.scrollWidth - el.clientWidth];
        })).toEqual([0, 320, 568, 0]);
      }
      await expect(back).toHaveText("返回快捷颜色");
      await expect(back.locator('[data-icon-name="chevronLeft"] svg')).toBeVisible();
      const close = panel.locator(".qk-drawer__close-trigger");
      const [left, right] = await Promise.all([back.boundingBox(), close.boundingBox()]);
      expect(left!.x).toBeLessThan(24);
      expect(Math.abs(left!.y + left!.height / 2 - right!.y - right!.height / 2)).toBeLessThan(1);
      const hex = panel.locator(".qk-color-picker__input");
      await expect(panel.locator(".qk-select__trigger")).toHaveCSS("height", "44px");
      await expect(hex).toHaveCSS("height", "44px");
      await hex.fill("#2468AC");
      await hex.press("Enter");
      await back.click();
      await expect(more).toBeFocused();
      await more.click();
      await expect(hex).toHaveValue("#2468AC");
      await page.keyboard.press("Escape");
      await expect(more).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
      await expect(panel).toBeHidden();
      await trigger.click();
      await more.click();
      await close.click();
      await expect(panel).toBeHidden();
      await trigger.click();
      await expect(more).toBeVisible();
    });

    test("the first color sheet follows the visible viewport while editing HEX", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 568 });
      await page.locator(host).getByRole("button", { name: "Fill color" }).click();
      const panel = page.getByRole("dialog", { name: "Fill color" });
      await panel.getByRole("button", { name: "更多颜色" }).click();
      const hex = panel.locator(".qk-color-picker__input");
      await hex.focus();
      for (const height of [358, 238, 568]) {
        await page.evaluate(value => {
          const viewport = window.visualViewport!;
          Object.defineProperty(viewport, "height", { configurable: true, value });
          viewport.dispatchEvent(new Event("resize"));
        }, height);
        await expect.poll(() => panel.evaluate(el => Math.round(el.getBoundingClientRect().bottom))).toBe(height);
        await expect(hex).toBeFocused();
        await expect(hex).toBeInViewport({ ratio: 1 });
        if (height >= 358) await expect(panel.locator(".qk-color-picker__area")).toBeInViewport({ ratio: 1 });
      }
    });

    test("a phone can reopen its palette while the previous drawer is exiting", async ({ page }) => {
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.setViewportSize({ width: 320, height: 568 });
      const trigger = page.locator(host).getByRole("button", { name: "Fill color" });
      const panel = page.getByRole("dialog", { name: "Fill color" });
      const more = panel.getByRole("button", { name: "更多颜色" });
      await trigger.click();
      await more.click();
      await panel.locator(".qk-drawer__close-trigger").click();
      await expect(panel).toBeHidden();
      await trigger.click();
      await expect(more).toBeVisible();
      await more.click();
      await panel.locator(".qk-drawer__close-trigger").click();
      await expect(page.locator(".qk-layout-color-sheet")).toHaveCount(0);
    });

    test("color controls share the default field height and use standard disclosure icons", async ({ page }) => {
      const editor = page.locator(host).locator(".qk-color-picker__editor");
      const back = editor.locator(".qk-color-picker__back");
      await expect(back).toHaveText("返回快捷颜色");
      const dropper = editor.locator(".qk-color-picker__eye-dropper");
      const format = editor.locator(".qk-select__trigger");
      for (const control of [back, dropper, format, editor.locator(".qk-color-picker__input")]) {
        await expect(control).toHaveCSS("height", "28px");
      }
      for (const icon of ["chevronLeft", "pipette", "chevronDown"]) {
        const image = editor.locator(`[data-icon-name="${icon}"]`);
        await expect(image).toHaveCSS("width", "16px");
        await expect(image).toHaveCSS("height", "16px");
      }
      await expect(dropper).toHaveCSS("width", "28px");
      await expect(format).toHaveCSS("padding-inline-end", "0px");
      await expect(format.locator(".qk-select__indicator")).toHaveCSS("width", "24px");
      await editor.evaluate(element => { element.style.width = "286px"; });
      const apply = editor.getByRole("button", { name: "Apply" });
      expect((await apply.boundingBox())!.y).toBe((await back.boundingBox())!.y);
      await expect(editor).toHaveCSS("row-gap", "6px");
      const value = editor.locator(".qk-color-picker__input");
      expect((await format.boundingBox())!.y).toBe((await value.boundingBox())!.y);
      await expect(format).toContainText("HEX");
      expect(await format.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
      await page.setViewportSize({ width: 390, height: 844 });
      await expect(dropper).toHaveCSS("width", "44px");
      await expect(dropper).toHaveCSS("height", "44px");
      await expect(back).toHaveCSS("height", "44px");
    });

    test("pointer-opened submenus accept Enter on the first enabled item after reopening", async ({ page }) => {
      const area = page.locator(host);
      await area.getByRole("button", { name: "Actions" }).click();
      const parent = page.locator("[data-qk-menu-content]");
      const child = page.locator("[data-qk-submenu-content]");
      for (const key of ["Escape", "Enter"]) {
        await parent.getByRole("menuitem", { name: "More" }).click();
        await expect(child).toBeFocused();
        await expect(child.locator("[role=menuitem][data-highlighted]")).toHaveText("Copy");
        await page.keyboard.press(key);
        await expect(child).toBeHidden();
        if (key === "Escape") await expect(parent).toBeFocused();
      }
      await expect(parent).toBeHidden();
      await expect(area.locator("output")).toHaveText("copy");
      await expect(area.getByLabel("Editor")).toBeFocused();
    });

    test("Escape leaves a single submenu and selection hands back focus once", async ({ page }) => {
      const area = page.locator(host);
      const trigger = area.getByRole("button", { name: "Actions" });
      await trigger.press("ArrowDown");
      const root = page.locator("[data-qk-menu-content]");
      const child = page.locator("[data-qk-submenu-content]");
      await expect(root).toBeFocused();
      await expect(root.getByText("More").locator("..")).toHaveAttribute("data-highlighted", "");
      for (const key of ["Escape", "ArrowLeft"]) {
        await page.keyboard.press("ArrowRight");
        await expect(child).toBeFocused();
        await expect(child.locator("[role=menuitem][data-highlighted]")).toHaveText("Copy");
        await page.keyboard.press(key);
        await expect(child).toBeHidden();
        await expect(root).toBeFocused();
      }
      await page.keyboard.press("ArrowRight");
      await expect(child).toBeFocused();
      await expect(child.locator("[role=menuitem][data-highlighted]")).toHaveText("Copy");
      await page.keyboard.press("Enter");
      await expect(root).toBeHidden();
      await expect(area.locator("output")).toHaveText("copy");
      await expect(area.getByLabel("Editor")).toBeFocused();
    });

    test("two consecutive Escape presses close a submenu and its parent", async ({ page }) => {
      const trigger = page.locator(host).getByRole("button", { name: "Actions" });
      await trigger.press("ArrowDown");
      const menu = page.locator("[data-qk-menu-content]");
      await expect(menu).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(page.locator("[data-qk-submenu-content]")).toBeFocused();
      await page.keyboard.press("Escape");
      await page.keyboard.press("Escape");
      await expect(menu).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.locator(host).locator("output")).toBeEmpty();
    });

    test("keyboard context invocation restores its region and preserves a command focus handoff", async ({ page }) => {
      const area = page.locator(host);
      const trigger = area.getByRole("group", { name: "Region" });
      const panel = page.locator("[data-qk-context-menu-content]");
      await trigger.press("Shift+F10");
      await expect(panel).toBeFocused();
      await expect(panel.locator("[role=menuitem][data-highlighted]")).toContainText("More");
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(trigger).toBeFocused();
      await trigger.click({ button: "right" });
      await panel.getByText("Rename").click();
      await expect(panel).toBeHidden();
      await expect(area.getByLabel("Editor")).toBeFocused();
      await expect(area.locator("output")).toHaveText("rename");
    });

    test("the bottom sheet spans the viewport across rotation and returns focus after selection", async ({ page }) => {
      const trigger = page.locator(host).getByRole("button", { name: "Share", exact: true });
      await trigger.click();
      const sheet = page.getByRole("dialog", { name: "Document actions" });
      const action = sheet.getByRole("button", { name: "Copy link" });
      await expect(action).toBeVisible();
      await expect(action).toHaveCSS("color", await sheet.evaluate(node => getComputedStyle(node).color));
      for (const [width, height] of [[1440, 900], [390, 844], [844, 390]] as const) {
        await page.setViewportSize({ width, height });
        await expect.poll(() => sheet.evaluate(node => {
          const { left, right, bottom } = node.getBoundingClientRect();
          return [left, innerWidth - right, innerHeight - bottom, node.scrollWidth - node.clientWidth];
        })).toEqual([0, 0, 0, 0]);
        expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
      await action.click();
      await expect(sheet).toBeHidden();
      await expect(trigger).toBeFocused();
      await expect(page.locator(host + " output")).toHaveText("link");
    });

    test("mixed actions align within their group and long filenames wrap without scrolling sideways", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await page.locator(host).getByText("Share", { exact: true }).click();
      const sheet = page.getByRole("dialog");
      const labels = sheet.locator(".qk-action-sheet__label");
      await expect(labels).toHaveCount(3);
      expect(await sheet.evaluate(el => el.querySelector(".qk-drawer__title")!.getBoundingClientRect().top >=
        el.querySelector(".qk-drawer__grabber")!.getBoundingClientRect().bottom)).toBe(true);
      const [first, next, other] = await labels.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().left));
      expect(next).toBe(first);
      expect(other).toBeLessThan(first!);
      expect(await sheet.locator(".qk-drawer__body, .qk-action-sheet__copy").evaluateAll(nodes =>
        nodes.every(n => n.scrollWidth <= n.clientWidth))).toBe(true);
      await page.keyboard.press("Escape");
      await expect(sheet).toBeHidden();
      await expect(page.locator(host + " output")).toBeEmpty();
    });

    test("a drawer close request can be refused and later accepted", async ({ page }) => {
      const trigger = page.locator(host).getByText("Inspect");
      await trigger.click();
      const dialog = page.getByRole("dialog", { name: "Properties" });
      await expect(dialog).toBeVisible();
      await expect(dialog).toHaveCSS("width", "420px");
      const close = dialog.locator(".qk-drawer__header-actions .qk-drawer__close-trigger");
      await expect(close).toHaveClass(/qk-icon-button--inline/);
      await expect(close).toHaveCSS("width", "16px");
      await expect(close).toHaveCSS("padding", "0px");
      await close.hover();
      await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
      await page.keyboard.press("Escape");
      await dialog.getByText("Unlock").click();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).toBeFocused();
    });
  });
}
