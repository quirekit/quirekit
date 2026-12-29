import { expect, test } from "@playwright/test";

for (const host of ["#react", "#vue"]) {
  test(host + " command search gives spare space to results and keeps the footer in view", async ({ page }) => {
    await page.goto("/tasks.html");
    const trigger = page.locator(host).getByRole("button", { name: "查找", exact: true });
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "切换文档" });
    const input = dialog.getByRole("combobox");
    await expect(input).toBeFocused();
    for (const viewport of [{ width: 1024, height: 768 }, { width: 680, height: 320 }]) {
      await page.setViewportSize(viewport);
      const spacing = await dialog.evaluate(el => {
        const box = el.getBoundingClientRect();
        const list = el.querySelector('[role="listbox"]')!.getBoundingClientRect();
        const footer = el.querySelector("footer")!.getBoundingClientRect();
        return {
          left: list.left - box.left, right: box.right - list.right,
          gap: footer.top - list.bottom, bottom: box.bottom - footer.bottom
        };
      });
      expect(spacing).toEqual({ left: 16, right: 16, gap: 6, bottom: 16 });
    }
    await input.press("End");
    await expect(dialog.getByRole("option").last()).toBeInViewport();
    await expect(dialog.getByText("按 Esc 取消")).toBeInViewport();
    await expect(input).toBeInViewport();
    await input.press("Escape");
    await expect(trigger).toBeFocused();
  });
}

test.describe("touch commands", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 780 } });

  for (const host of ["#react", "#vue"]) {
    test(host + " activates one result per tap and retains the search field", async ({ page }) => {
      await page.goto("/tasks.html");
      const example = page.locator(host);
      await example.getByRole("button", { name: "查找", exact: true }).tap();
      const palette = page.getByRole("dialog", { name: "切换文档" });
      const input = palette.getByRole("combobox");
      await expect(input).toBeFocused();
      const first = palette.getByRole("option", { name: "工作记录 1", exact: true });
      await first.tap();
      await expect(example.locator("output")).toHaveText("0");
      await expect(input).toBeFocused();
      await first.tap();
      await expect(example.locator("output")).toHaveText("0,0");
      await input.press("Escape");
      await expect(palette).toBeHidden();
    });
  }
});
