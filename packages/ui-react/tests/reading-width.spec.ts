import { expect, test } from "@playwright/test";
import { revisions } from "../examples/task-service";

/**
 * The positioned ending can fit within scrollWidth even when the start is elided.
 * @param element - Rendered attachment name.
 * @returns Whether the two unabridged pieces fit together in the label.
 */
function fitsName(element: Element) {
  const start = document.createRange();
  start.selectNodeContents(element.firstChild!);
  const width = start.getBoundingClientRect().width + element.lastElementChild!.getBoundingClientRect().width;
  return width <= element.getBoundingClientRect().width + 0.5;
}

for (const host of ["#react", "#vue"]) {
  test(host + " keeps revisions distinct and the count unit stable through a keyboard download", async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 920 });
    await page.goto("/tasks.html");
    const area = page.locator(host);
    for (const { id, name } of revisions) {
      const file = area.locator('[data-attachment-id="' + id + '"]');
      const label = file.locator(".qk-attachment__name");
      await expect(label).toHaveAttribute("title", name);
      await expect(label).toHaveText(name);
      const ending = label.locator(".qk-attachment__end");
      await expect(ending).toHaveText(new RegExp(id + "\\.docx$"));
      await expect(ending).toBeVisible();
      expect(await label.evaluate(fitsName)).toBe(false);
      expect(await label.evaluate(element => {
        const ending = element.lastElementChild!;
        const selection = window.getSelection()!;
        selection.selectAllChildren(element);
        const copy = selection.toString();
        selection.removeAllRanges();
        const label = element.getBoundingClientRect();
        const tail = ending.getBoundingClientRect();
        const offset = getComputedStyle(element).direction === "rtl" ? tail.left - label.left : label.right - tail.right;
        return { copy, endingFits: ending.scrollWidth <= ending.clientWidth && Math.abs(offset) < 1 };
      })).toEqual({ copy: name, endingFits: true });
    }
    const suffix = area.locator(".qk-statistic__suffix");
    const left = await suffix.evaluate(el => el.getBoundingClientRect().left);
    const button = area.getByRole("button", { name: "下载 " + revisions[1]!.name, exact: true });
    await button.press("Enter");
    await expect(area.locator("output")).toHaveText("v3");
    await expect(button).toBeFocused();
    await expect(area.locator(".qk-statistic__value")).toHaveText("1,000");
    expect(await suffix.evaluate(el => el.getBoundingClientRect().left)).toBeCloseTo(left, 1);
    await page.setViewportSize({ width: 720, height: 920 });
    for (const label of await area.locator(".qk-attachment__name").all()) {
      expect(await label.evaluate(fitsName)).toBe(true);
    }
    await area.getByRole("button", { name: "下载 " + revisions[0]!.name, exact: true }).click();
    await expect(area.locator("output")).toHaveText("v3,v2");
    await expect(area.locator(".qk-statistic__value")).toHaveText("1,001");
  });
}
