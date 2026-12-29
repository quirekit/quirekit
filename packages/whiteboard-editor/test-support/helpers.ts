import { expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

/** @param page - Standalone whiteboard page. @param label - Visible language or appearance choice. */
export async function selectWhiteboardSetting(page: Page, label: "中文" | "English" | "浅色" | "深色" | "Light" | "Dark"): Promise<void> {
  const language = label === "中文" || label === "English";
  const settings = page.getByRole("button", { name: /^(设置|Settings)$/ });
  const direct = page.getByRole("button", { name: language ? /^(界面语言|Interface language)[：:]/u : /^(外观|Appearance)[：:]/u });
  await direct.or(settings).click();
  await page.getByRole("menuitemradio", { name: label, exact: true }).click();
  await expect(page.getByRole("menu")).toBeHidden();
}

/** @param page - Product page with an open whiteboard. @param text - Native text input to retain. @param locale - Expected workspace language. */
export async function drawWhiteboard(page: Page, text = "共享白板测试", locale = "zh-CN"): Promise<void> {
  await page.getByRole("radio", { name: locale === "en" ? "Rectangle" : "矩形", exact: true }).click();
  const bounds = (await page.locator("canvas.qk-board-canvas").boundingBox())!;
  await page.mouse.move(bounds.x + 320, bounds.y + 150); await page.mouse.down();
  await page.mouse.move(bounds.x + 580, bounds.y + 290, { steps: 8 }); await page.mouse.up();
  await page.getByRole("radio", { name: locale === "en" ? "Text" : "文字", exact: true }).click();
  await page.mouse.click(bounds.x + 350, bounds.y + 200); await page.keyboard.insertText(text);
}

/** @param page - Live workspace. @returns Native exported source, after flushing active input. */
export async function exportWhiteboard(page: Page): Promise<{ elements: { type: string; text?: string }[] }> {
  const files = page.getByRole("button", { name: "文件", exact: true });
  const direct = page.getByRole("button", { name: "下载源文件", exact: true });
  await expect(direct.or(files).first()).toBeVisible();
  const compact = await files.isVisible();
  if (compact) await files.click();
  const action = compact ? page.getByRole("menuitem", { name: "下载源文件" }) : direct;
  const pending = page.waitForEvent("download");
  await action.click();
  const download = await pending;
  return JSON.parse(await readFile((await download.path())!, "utf8"));
}

/** @param page - Product page. */
export async function saveWhiteboard(page: Page): Promise<void> {
  const dialog = page.getByRole("dialog", { name: "编辑白板", exact: true });
  await dialog.getByRole("button", { name: "保存白板", exact: true }).click();
  await expect(dialog).toBeHidden();
}

/** @param page - Product page after reopening a saved board. */
export async function expectEditableWhiteboard(page: Page): Promise<void> {
  const scene = await exportWhiteboard(page);
  expect(scene.elements.some(element => element.type === "rectangle")).toBe(true);
  expect(scene.elements.some(element => element.type === "text" && element.text === "共享白板测试")).toBe(true);
}

/**
 * @param page - Compact workspace with more actions than fit on one row.
 * @param direction - Arrow leading to the first or last group of controls.
 */
export async function pageProperties(page: Page, direction: "previous" | "next"): Promise<void> {
  const arrow = page.locator('.qk-board-style [data-qk-toolbar-scroll="' + direction + '"]');
  await expect(arrow).toBeInViewport({ ratio: 1 });
  await expect.poll(async () => {
    if (await arrow.isEnabled()) await arrow.click();
    return arrow.isDisabled();
  }).toBeTruthy();
}
