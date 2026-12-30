import type { FileChooser, Page } from "@playwright/test";

/** Files accepted by a native file chooser. */
type ChosenFiles = Parameters<FileChooser["setFiles"]>[0];

/** @param page - Live workspace. @param label - File menu item to activate. */
export async function chooseFileMenu(page: Page, label: string): Promise<void> {
  await page.getByRole("button", { name: "文件", exact: true }).click();
  const menu = page.getByRole("menuitem", { name: label, exact: true });
  const panel = page.getByRole("dialog", { name: "文件", exact: true });
  await menu.or(panel.getByRole("button", { name: label, exact: true })).click();
}

/** @param page - Live workspace. @param files - Files picked in the native import chooser. */
export async function importMindFile(page: Page, files: ChosenFiles): Promise<void> {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), chooseFileMenu(page, "导入…")]);
  await chooser.setFiles(files);
}

/** @param page - Live workspace. @param format - Export submenu item; the caller awaits the download. */
export async function chooseExport(page: Page, format: string): Promise<void> {
  await page.getByRole("button", { name: "文件", exact: true }).click();
  await page.getByRole("menuitem", { name: "导出", exact: true }).click();
  await page.getByRole("menuitem", { name: format, exact: true }).click();
}

