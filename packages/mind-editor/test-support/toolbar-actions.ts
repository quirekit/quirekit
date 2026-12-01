import type { FileChooser, Page } from "@playwright/test";

/** Files accepted by a native file chooser. */
type ChosenFiles = Parameters<FileChooser["setFiles"]>[0];

/** @param page - Live workspace. @param label - File menu item to activate. */
export async function chooseFileMenu(page: Page, label: string): Promise<void> {
  await page.getByRole("button", { name: "文件", exact: true }).click();
  await page.getByRole("menuitem", { name: label, exact: true }).click();
}

/** @param page - Live workspace. @param files - Files picked in the native import chooser. */
export async function importMindFile(page: Page, files: ChosenFiles): Promise<void> {
  await page.getByRole("button", { name: "文件", exact: true }).click();
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByRole("menuitem", { name: "导入…", exact: true }).click()]);
  await chooser.setFiles(files);
}

/** @param page - Live workspace. @param format - Export submenu item; the caller awaits the download. */
export async function chooseExport(page: Page, format: string): Promise<void> {
  await page.getByRole("button", { name: "文件", exact: true }).click();
  await page.getByRole("menuitem", { name: "导出", exact: true }).click();
  await page.getByRole("menuitem", { name: format, exact: true }).click();
}

