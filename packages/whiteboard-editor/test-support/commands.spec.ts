import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** @param page - Running workspace. @param label - Localized command. */
async function run(page: Page, label: string): Promise<void> {
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  const search = page.getByRole("combobox", { name: "命令菜单", exact: true });
  await search.fill(label);
  await page.getByRole("option", { name: label, exact: true }).click();
}

/** @param page - Running workspace. @returns Active scene. */
async function scene(page: Page) {
  return page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
}

test("native Mermaid connects labelled nodes, SVG retains only the selection, map never edits", async ({ page }) => {
  await page.goto("/");
  await run(page, "插入 Mermaid 图表");
  await page.getByRole("button", { name: "插入", exact: true }).click();
  await expect.poll(async () => (await scene(page)).length).toBe(9);
  const nodes = await scene(page);
  expect(nodes.filter((e) => e.type === "arrow" && e.startBinding && e.endBinding)).toHaveLength(2);
  await run(page, "显示小地图");
  await page.getByLabel("小地图").click();
  expect(await scene(page)).toEqual(nodes);
  await run(page, "从表格插入柱状图");
  await page.getByRole("textbox", { name: "柱状图" }).fill("项目\\t数值\n苹果\\t3\n梨\\t-4".replaceAll("\\t", "\t"));
  await page.getByRole("button", { name: "插入", exact: true }).click();
  await expect.poll(async () => (await scene(page)).length).toBe(16);
  const pending = page.waitForEvent("download");
  await run(page, "导出选区 SVG");
  const svg = await readFile(await (await pending).path(), "utf8");
  expect(svg).toContain("苹果");
  expect(svg).not.toContain("草稿");
  expect(svg).toContain("<path");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect(await scene(page)).toEqual(nodes);
});

test("rendered Mermaid keeps editable source for unsupported sequence blocks", async ({ page }) => {
  await page.goto("/");
  await run(page, "插入 Mermaid 图表");
  const source = "sequenceDiagram\nloop Retry\nAlice->>Bob: Hello\nend";
  await page.getByRole("textbox", { name: "Mermaid" }).fill(source);
  await page.getByRole("button", { name: "插入", exact: true }).click();
  await expect.poll(async () => (await scene(page))[0]?.type, { timeout: 15000 }).toBe("image");
  await run(page, "编辑 Mermaid 源码");
  await expect(page.getByRole("textbox", { name: "Mermaid" })).toHaveValue(source);
});

test("multiple clicks make a polyline with editable vertices and one history entry", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "直线", exact: true }).click();
  await page.mouse.click(480, 420);
  await page.mouse.click(620, 240);
  await page.mouse.click(840, 380);
  await page.keyboard.press("Enter");
  expect((await scene(page))[0]?.points).toHaveLength(3);
  await page.keyboard.down("Alt");
  await page.mouse.click(620, 240);
  await page.keyboard.up("Alt");
  expect((await scene(page))[0]?.points).toHaveLength(2);
  await page.keyboard.press("Control+z");
  expect((await scene(page))[0]?.points).toHaveLength(3);
});

for (const [kind, diagram, caption] of [
  ["sequence", "sequenceDiagram\nparticipant A as Client\nA->>B: Order\nB-->>A: Received", "Order"],
  ["state", "stateDiagram-v2\n[*] --> Draft\nDraft --> Sent : Send\nSent --> [*]", "Send"],
  ["class", "classDiagram\nclass Product {\n +String name\n}\nProduct <|-- Order", "name"],
  ["entity", "erDiagram\nUSER ||--o{ ORDER : places", "places"]
] as const) test("editable Mermaid " + kind, async ({ page }) => {
  await page.goto("/");
  await run(page, "插入 Mermaid 图表");
  await page.getByRole("textbox", { name: "Mermaid" }).fill(diagram);
  await page.getByRole("button", { name: "插入", exact: true }).click();
  await expect.poll(async () => (await scene(page)).some(item => item.type === "text" && String(item.originalText).includes(caption))).toBeTruthy();
  const items = await scene(page);
  expect(items.some(item => item.type === "image")).toBe(false);
  expect(items.some(item => item.type === "arrow" && (kind === "sequence" || (item.startBinding && item.endBinding)))).toBe(true);
  await page.getByRole("button", { name: "保存到本机", exact: true }).click();
  await expect(page.getByText("已保存到本机").first()).toBeVisible();
  await page.reload();
  await page.locator(".qk-board").waitFor();
  expect((await scene(page)).map(item => item.id)).toEqual(items.map(item => item.id));
  await page.locator(".qk-board").focus();
  await page.keyboard.press("Control+a");
  await page.keyboard.press("Delete");
  expect((await scene(page)).filter(item => !item.isDeleted)).toHaveLength(0);
});
