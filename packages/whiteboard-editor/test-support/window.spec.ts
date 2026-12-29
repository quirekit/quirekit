import { expect, test } from "@playwright/test";

test("library has breathing room and sticky notes offer a real size and appearance picker", async ({ page }) => {
  await page.goto("/");
  const library = page.getByRole("button", { name: "素材库", exact: true });
  await library.hover();
  const inset = await library.evaluate(el => {
    const box = el.getBoundingClientRect();
    return el.querySelector("svg")!.getBoundingClientRect().left - box.left;
  });
  expect(inset).toBeGreaterThanOrEqual(6);
  await library.click();
  await page.getByRole("button", { name: "插入便签", exact: true }).click();
  const size = page.getByRole("combobox", { name: "字号", exact: true });
  await size.click();
  await page.getByRole("option", { name: "32", exact: true }).click();
  await expect(size).toHaveValue("32");
  await size.fill("27");
  await size.press("Enter");
  await expect(size).toHaveValue("27");
  const style = page.locator(".qk-board-note-design button").first();
  await style.click();
  await page.getByRole("option", { name: "窗口" }).click();
  const title = page.locator(".qk-board-note-window");
  await expect(title).toBeVisible();
  await title.getByRole("button", { name: "全屏预览" }).click();
  await expect(page.getByRole("dialog")).toContainText("想法");
  await page.keyboard.press("Escape");
  await title.getByRole("button", { name: /关闭/ }).click();
  await expect(title).toHaveCount(0);
  await expect(style).toContainText("普通");
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  const source = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect((await source())[0]?.customData).toMatchObject({ noteStyle: "window" });
  await page.getByRole("button", { name: "撤销", exact: true }).click();
  expect((await source())[1]).toMatchObject({ text: "想法", fontSize: 27 });
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements.filter(e => !e.isDeleted))).toHaveLength(3);
});

test("website modes reload with distinct permissions and pause actually releases its frame", async ({ page }) => {
  await page.route("https://example.org/**", route => route.fulfill({ contentType: "text/html", body: "<p>Test site</p>" }));
  await page.goto("/");
  await page.getByRole("radio", { name: "嵌入网页", exact: true }).click();
  await page.locator(".qk-board-canvas").click({ position: { x: 450, y: 300 } });
  const address = page.locator(".qk-board-address input");
  await address.fill("https://example.org/");
  await address.press("Enter");
  const card = page.locator(".qk-board-web");
  await card.getByRole("button", { name: "加载网页" }).click();
  await expect(card.locator("iframe")).toHaveAttribute("sandbox", "allow-scripts");
  await card.getByText("阅读", { exact: true }).click();
  await expect(card.locator("iframe")).toHaveAttribute("sandbox", "allow-same-origin");
  await card.getByRole("button", { name: "暂停预览" }).click();
  await expect(card.locator("iframe")).toHaveCount(0);
  await card.getByRole("button", { name: "继续预览" }).click();
  await expect(card.locator("iframe")).toHaveAttribute("sandbox", "allow-same-origin");
  await card.getByRole("button", { name: "关闭" }).click();
  await expect(card.locator("iframe")).toHaveCount(0);
  await expect(card.getByRole("button", { name: "加载网页" })).toBeVisible();
});

test.describe("window controls at the edge of a phone", () => {
  test.use({ viewport: { width: 320, height: 568 }, isMobile: true, hasTouch: true });
  test("a small note at the bottom keeps all three controls clear of the dock", async ({ page }) => {
    await page.goto("/");
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    await button("文件").tap();
    await page.getByRole("menuitem", { name: "素材库", exact: true }).tap();
    await button("插入便签").tap();
    await page.locator(".qk-board-note-design button").first().tap();
    await page.getByRole("option", { name: "窗口" }).tap();
    await page.locator(".qk-board-canvas").evaluate(el => {
      const board = window.whiteboardDemo!;
      const note = board.captureDraft()!.elements[0]!;
      // Leave just enough room for the selection handles above the phone dock.
      const k = 0.3;
      const x = Number(note.x) + Number(note.width) / 2;
      const y = Number(note.y) + Number(note.height) - (el.clientHeight / 2 - 77) / k;
      board.restoreViewport!({ point: { x, y }, k });
    });
    const lights = page.locator(".qk-board-note-window");
    await expect(lights).toHaveAttribute("data-outside", "");
    const bounds = (await lights.boundingBox())!;
    expect(bounds.y + bounds.height).toBeLessThan((await page.locator(".qk-board-dock").boundingBox())!.y);
    await button("收起内容").tap();
    await button("展开内容").tap();
    await button("全屏预览").tap();
    await expect(page.getByRole("dialog")).toContainText("想法");
    await page.keyboard.press("Escape");
    await button("关闭窗口，保留便签").tap();
    await expect(lights).toHaveCount(0);
  });
});
