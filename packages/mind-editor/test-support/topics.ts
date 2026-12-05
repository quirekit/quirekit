import { expect, type Locator, type Page } from "@playwright/test";

/** Options of a real click on one topic. */
type TopicClick = Parameters<Locator["click"]>[0];

/**
 * Selects one topic with the pointer. The toolbar of the previous selection floats over
 * neighbouring topics, so an empty part of the canvas is clicked first.
 *
 * @param page - Live workspace. @param text - Exact topic text. @param options - Pointer options.
 */
export async function pickTopic(page: Page, text: string, options?: TopicClick): Promise<void> {
  const canvas = (await page.locator("[data-quirekit-mind-map]").boundingBox())!;
  await page.mouse.click(canvas.x + canvas.width - 12, canvas.y + canvas.height - 12);
  await expect(page.getByRole("toolbar", { name: "选中内容的操作", exact: true })).toBeHidden();
  await page.locator(".smm-node").getByText(text, { exact: true }).first().click(options);
}

/** @param scope - Page or host task. @param name - Button label. @returns The button in the main toolbar, not its copy beside the selection. */
export function mainToolbarButton(scope: Page | Locator, name: string): Locator {
  return scope.getByRole("toolbar", { name: "思维导图工具栏", exact: true }).getByRole("button", { name, exact: true });
}
