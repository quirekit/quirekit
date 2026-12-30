import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("outline to editable objects, export selection, reopen every format and preserve the original page", async ({ page }) => {
  await page.goto("/");
  await page.locator(".qk-board-canvas").waitFor();
  const source = "# 设计评审\n- 触控反馈\n  - 双指缩放\n- 桌面端";
  const picker = page.locator('input[accept*=".qmind"]');
  const scene = () => page.evaluate(async () => await window.whiteboardDemo!.getScene());
  await picker.setInputFiles({ name: "outline.md", mimeType: "text/markdown", buffer: Buffer.from(source) });
  await expect.poll(async () => (await scene()).elements.length).toBe(11);
  const original = await scene();
  expect(original.elements.filter((e) => e.type === "arrow" && e.startBinding && e.endBinding)).toHaveLength(3);
  expect(original.elements.filter((e) => e.containerId)).toHaveLength(4);
  const downloads = [];
  for (const label of ["QMind", "Markdown 大纲", "思维导图 JSON", "XMind", "可编辑白板文档"]) {
    await page.getByRole("button", { name: "命令菜单", exact: true }).click();
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.getByRole("option", { name: "将选区导出为 " + label }).click()
    ]);
    const bytes = await readFile(await download.path());
    if (label === "QMind") {
      expect(download.suggestedFilename()).toMatch(/\.qmind$/);
      expect(JSON.parse(bytes.toString())).toMatchObject({ format: "qmind", version: 1, mindMap: { root: { text: "设计评审" } } });
    }
    if (label === "Markdown 大纲") expect(bytes.toString().trim()).toBe(source);
    downloads.push({ name: download.suggestedFilename(), mimeType: "application/octet-stream", buffer: bytes });
  }
  for (const file of downloads) {
    await picker.setInputFiles(file);
    await expect
      .poll(() => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements.length))
      .toBe(file.name.endsWith(".board.md") ? 11 : 22);
    if (file.name.endsWith(".board.md")) await expect.poll(async () => (await scene()).quirekitPages?.rest.length).toBe(1);
    const text = await page.evaluate(() =>
      window
        .whiteboardDemo!.getPage()
        .scene.elements.filter((e) => e.type === "text")
        .map((e) => e.text)
    );
    expect(text).toContain("双指缩放");
    await page.getByRole("button", { name: "撤销", exact: true }).click();
    expect(await scene()).toEqual(original);
  }
  await picker.setInputFiles({ name: "bad.xmind", mimeType: "application/octet-stream", buffer: Buffer.from("oops") });
  await expect(page.getByText("无法导入", { exact: false })).toBeVisible();
  expect(await scene()).toEqual(original);
});

test("pasted outline has a concise field label, cancels without insertion and can be undone in one step", async ({ page }) => {
  await page.goto("/");
  const original = await page.locator(".qk-board-canvas").evaluate(() => window.whiteboardDemo!.getScene());
  const field = page.getByRole("textbox", { name: "Markdown 大纲", exact: true });
  for (const cancel of [true, false]) {
    await page.getByRole("button", { name: "命令菜单", exact: true }).click();
    await page.getByRole("option", { name: "粘贴 Markdown 大纲" }).click();
    await expect(field).toBeFocused({ timeout: 3000 });
    await field.fill("");
    await expect(field).toHaveAttribute("placeholder", /^请输入\s*Markdown 大纲$/);
    await field.fill("# 采购\n- 清单\n- 预算");
    if (cancel) await field.press("Escape");
    else {
      await page.getByRole("button", { name: "插入", exact: true }).click();
      await expect(field).toHaveCount(0);
      const items = await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements);
      expect(items.filter(item => item.type === "text").map(item => item.text)).toEqual(["采购", "清单", "预算"]);
      await page.getByRole("button", { name: "撤销", exact: true }).click();
    }
    await expect(field).toHaveCount(0);
    expect(await page.evaluate(() => window.whiteboardDemo!.getScene())).toEqual(original);
  }
});
