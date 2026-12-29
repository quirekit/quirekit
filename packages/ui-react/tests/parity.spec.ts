import { test, expect, type Page } from "@playwright/test";

const adapters = ["/", "/vue.html"] as const;

/** @param page - Browser under test. @param path - Adapter page. @returns Runtime errors collected during the scenario. */
async function load(page: Page, path: string) {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.goto(path);
  await expect(page.getByRole("toolbar")).toBeVisible();
  return errors;
}

for (const path of adapters) {
  test.describe(path === "/" ? "React StrictMode" : "Vue", () => {
    test("roves, skips unavailable controls, activates and explains disabled commands", async ({ page }) => {
      const errors = await load(page, path);
      const bar = page.getByRole("toolbar");
      const first = bar.getByRole("button", { name: "加粗" });
      await expect(bar.locator('[tabindex="0"]')).toHaveCount(1);
      await expect(first).toHaveAttribute("tabindex", "0");
      await first.press("Space");
      await expect(first).toHaveAttribute("aria-pressed", "true");
      await expect(page.locator("article p").first()).toHaveCSS("font-weight", "700");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await page.keyboard.press("ArrowRight");
      await expect(bar.getByRole("button", { name: "左对齐" })).toBeFocused();
      await page.keyboard.press("End");
      await expect(bar.getByRole("button", { name: "右对齐" })).toBeFocused();
      await page.keyboard.press("ArrowRight");
      await expect(first).toBeFocused();
      await bar.getByRole("button", { name: "插入链接" }).hover();
      await expect(page.getByRole("tooltip")).toContainText("请先选择文字");
      await page.getByRole("button", { name: "重置格式" }).click();
      await expect(first).toHaveAttribute("aria-pressed", "false");
      expect(errors).toEqual([]);
    });

    test("unbroken document names and translated actions fit a narrow sharing dialog", async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 640 });
      await load(page, path);
      const trigger = page.getByRole("button", { name: "分享", exact: true });
      await expect(trigger).toHaveAttribute("data-scope", "dialog");
      await expect(trigger).toHaveAttribute("data-part", "trigger");
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await expect(dialog).toBeVisible();
      // Simulate an in-place translation while the real overlay and controls are mounted.
      await dialog.locator(".qk-dialog__description").evaluate(el => {
        el.textContent = "Jahresabschlussbericht_2026_AbteilungsübergreifendeZusammenfassung.pdf";
      });
      await dialog.locator('button[type="submit"] .qk-button__label').evaluate(el => {
        el.textContent = "Dokument für alle Teammitglieder freigeben";
      });
      const actions = dialog.locator("footer button");
      const [cancel, share] = await actions.evaluateAll(buttons => buttons.map(button => {
        const { y, height } = button.getBoundingClientRect();
        return y + height / 2;
      }));
      expect(cancel).toBeCloseTo(share!, 0);
      // The invisible tap target extends past a compact face. Check the visible labels and icons inside every button.
      expect(await dialog.evaluate(el => [...el.querySelectorAll("header, footer, button, .qk-dialog__heading"), el]
        .every(n => {
          if (!n.matches("button")) return n.scrollWidth <= n.clientWidth + 1 && n.scrollHeight <= n.clientHeight + 1;
          const box = n.getBoundingClientRect();
          return [...n.children].every(child => {
            const content = child.getBoundingClientRect();
            return content.top >= box.top && content.bottom <= box.bottom && content.left >= box.left && content.right <= box.right
              && child.scrollWidth <= child.clientWidth + 1 && child.scrollHeight <= child.clientHeight + 1;
          });
        }))).toBe(true);
      await page.keyboard.press("Escape");
      await expect(trigger).toBeFocused();
    });

    test.describe("touch feedback", () => {
      test.use({ hasTouch: true });
      test("tapping a portalled option leaves no native highlight on dismissal", async ({ page, browserName }) => {
        for (const width of [320, 390]) {
          await page.setViewportSize({ width, height: 740 });
          const errors = await load(page, path);
          const trigger = page.getByRole("combobox", { name: "可见范围" });
          await trigger.tap();
          const row = page.getByRole("option", { name: "团队可见" });
          await expect(row).toBeVisible();
          if (browserName !== "firefox") {
            for (const target of [trigger, row]) {
              await expect(target).toHaveCSS("-webkit-tap-highlight-color", "rgba(0, 0, 0, 0)");
            }
          }
          await row.tap();
          await expect(row).toBeHidden();
          await expect(trigger).toHaveText("团队可见");
          await expect(page.locator('select[name="access"]')).toHaveValue("team");
          expect(errors).toEqual([]);
        }
      });
    });

    test("selects by keyboard and isolates the modal's form and focus", async ({ page }) => {
      const errors = await load(page, path);
      const trigger = page.getByRole("combobox", { name: "可见范围" });
      await trigger.press("Enter");
      await expect(page.getByRole("option", { name: "指定成员" })).toBeDisabled();
      await page.keyboard.press("End");
      await page.keyboard.press("Enter");
      await expect(trigger).toHaveText("团队可见");
      await expect(page.locator('select[name="access"]')).toHaveValue("team");
      await page.getByLabel("切换主题").click();
      const share = page.getByRole("button", { name: "分享", exact: true });
      await share.click();
      const dialog = page.getByRole("dialog", { name: "分享文稿" });
      const field = dialog.getByRole("combobox", { name: "阅读权限" });
      await expect(field).toHaveText("团队可见");
      await field.click();
      const list = page.locator(".qk-select__positioner--modal .qk-select__content");
      await expect(list).toBeVisible();
      expect(await list.evaluate(el => el.closest("[data-qk-scheme]")?.getAttribute("data-qk-scheme"))).toBe("dark");
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();
      await expect(dialog).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(share).toBeFocused();
      await share.click();
      await field.click();
      await page.getByRole("option", { name: "仅自己" }).click();
      await dialog.getByRole("button", { name: "确认分享" }).click();
      await expect(page.getByRole("status")).toHaveText("已分享 · 仅自己");
      await expect(trigger).toHaveText("仅自己");
      await expect(page.locator("body > [data-qk-theme-surface]")).toHaveCount(0);
      expect(errors).toEqual([]);
    });

    test("reveals the active item and releases overflow after resizing", async ({ page }) => {
      const errors = await load(page, path);
      const bar = page.getByRole("toolbar");
      await bar.evaluate(element => { element.style.width = "166px"; });
      await expect(bar.locator("[data-qk-toolbar-scroll]")).toHaveCount(2);
      await bar.getByRole("button", { name: "加粗" }).press("End");
      await expect(bar.getByRole("button", { name: "右对齐" })).toBeFocused();
      await expect.poll(() => bar.locator("[data-qk-toolbar-viewport]").evaluate(el => el.scrollLeft)).toBeGreaterThan(0);
      await bar.evaluate(element => { element.style.width = ""; element.setAttribute("dir", "rtl"); });
      await expect(bar.locator("[data-qk-toolbar-scroll]")).toHaveCount(0);
      await bar.getByRole("button", { name: "加粗" }).press("ArrowLeft");
      await expect(bar.getByRole("button", { name: "斜体" })).toBeFocused();
      expect(errors).toEqual([]);
    });
  });
}

test("the two adapters paint the same controls in both schemes", async ({ page }) => {
  const samples: Buffer[][] = [];
  for (const path of adapters) {
    const errors = await load(page, path);
    const images: Buffer[] = [];
    const section = page.locator("section");
    for (const scheme of ["light", "dark"]) {
      if (scheme === "dark") await page.getByLabel("切换主题").click();
      await page.mouse.move(0, 0);
      await expect(page.locator("main").locator("..")).toHaveAttribute("data-qk-scheme", scheme);
      const bar = page.getByRole("toolbar");
      await expect(bar).toHaveCSS("border-width", "1px");
      await expect(bar).toHaveCSS("border-style", "solid");
      await expect(bar).toHaveCSS("box-shadow", "none");
      expect(await bar.evaluate(node => {
        const style = getComputedStyle(node);
        return style.borderTopColor !== style.backgroundColor && style.borderTopColor !== "rgba(0, 0, 0, 0)";
      })).toBe(true);
      const field = page.getByRole("combobox", { name: "可见范围" });
      await expect(field).toHaveCSS("border-top-width", "1px");
      await expect(field).toHaveCSS("border-top-style", "solid");
      await expect(field).not.toHaveCSS("border-top-color", "rgba(0, 0, 0, 0)");
      await expect(field).not.toHaveCSS("border-top-color", await field.evaluate(node => getComputedStyle(node).backgroundColor));
      images.push(await section.screenshot({ animations: "disabled" }));
      await page.getByRole("button", { name: "分享", exact: true }).click();
      const modal = page.getByRole("dialog");
      await expect(modal).toBeVisible();
      await modal.getByRole("combobox").click();
      const list = page.locator(".qk-select__content");
      await expect(list).toBeVisible();
      await page.mouse.move(0, 0);
      images.push(await list.screenshot({ animations: "disabled" }));
      await page.keyboard.press("Escape");
      await expect(list).toBeHidden();
      await page.keyboard.press("Escape");
      await expect(modal).toBeHidden();
    }
    samples.push(images);
    expect(errors).toEqual([]);
  }
  for (const [index, image] of samples[0]!.entries()) {
    const reference = samples[1]![index]!;
    if (!image.equals(reference)) {
      await test.info().attach("react-" + index, { body: image, contentType: "image/png" });
      await test.info().attach("vue-" + index, { body: reference, contentType: "image/png" });
    }
    expect(image.equals(reference), "same-browser screenshot pair " + index).toBe(true);
  }
});
