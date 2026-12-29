import { expect, test, type Page } from "@playwright/test";
import { area, center } from "../src/board/model/geometry";
import type { Item } from "../src/board/model/types";
import { exportWhiteboard, selectWhiteboardSetting } from "./helpers";

/** @param page - Browser workspace. @returns Canvas-relative pointer and menu actions. */
async function workspace(page: Page) {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  await expect(canvas).toBeVisible();
  const box = (await canvas.boundingBox())!;
  const menu = page.getByRole("menu");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const item = (name: string) => menu.getByRole("menuitem", { name: new RegExp("^" + name + "( |$)", "u") });
  const open = async (x: number, y: number) => {
    await page.mouse.click(box.x + x, box.y + y, { button: "right" });
    await expect(menu).toBeVisible();
  };
  return { box, button, item, menu, open, canvas };
}

test("right click keeps the group and pastes a fresh bound copy at the zoomed canvas point", async ({ page }) => {
  const { box, button, item, menu, open } = await workspace(page);
  await button("放大").click();
  await button("素材库").click();
  await button("插入薄荷绿便签").click();
  await open(box.width / 2, box.height / 2);
  // Tape and caption are native parts of a note. Only an explicit outer group can be ungrouped.
  await expect(item("取消组合")).toHaveCount(0);
  await expect(item("组合")).toHaveCount(0);
  await item("复制").click();
  await expect(menu).toHaveCount(0);
  await open(265, 330);
  await expect(item("删除")).toHaveCount(0);
  await item("粘贴").click();
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(6);
  const items = (await exportWhiteboard(page)).elements as Item[];
  expect(items[4]!.containerId).toBe(items[3]!.id);
  expect(items[3]!.groupIds).toEqual(items[5]!.groupIds);
  expect(items[3]!.groupIds).not.toEqual(items[0]!.groupIds);
  const position = center(area(items.slice(3)));
  expect(position.x).toBeCloseTo(box.width / 2 + (265 - box.width / 2) / 1.25, 0);
  expect(position.y).toBeCloseTo(box.height / 2 + (330 - box.height / 2) / 1.25, 0);
  await open(265, 330);
  await item("剪切").click();
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(3);
  await button("撤销").click();
  expect((await exportWhiteboard(page)).elements).toEqual(items);
});

test("context selection supports multiple shapes, lock, keyboard dismissal and read-only browsing", async ({ page }) => {
  const { canvas, button, item, menu, open, box } = await workspace(page);
  for (const x of [300, 720]) {
    await page.getByRole("radio", { name: "矩形" }).click();
    await canvas.click({ position: { x, y: 260 } });
  }
  await canvas.click({ position: { x: 300, y: 260 }, modifiers: ["Shift"] });
  await open(720, 260);
  await item("组合").click();
  await open(300, 260);
  await item("锁定").click();
  await open(720, 260);
  await expect(item("删除")).toHaveCount(0);
  await item("解锁").click();
  await page.keyboard.press("Shift+F10");
  await expect(item("取消组合")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(page.locator(".qk-board")).toBeFocused();
  await button("更多选区操作").click();
  await expect(item("取消组合")).toBeVisible();
  await page.keyboard.press("Escape");
  await open(300, 260);
  await item("删除").click();
  expect((await exportWhiteboard(page)).elements).toEqual([]);
  await button("撤销").click();
  await open(300, 260);
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  await expect(menu).toHaveCount(0);
  await open(box.width - 4, box.height - 95);
  await expect(item("适应画布")).toBeInViewport({ ratio: 1 });
  await expect(item("粘贴")).toHaveCount(0);
  await expect(item("删除")).toHaveCount(0);
});

test("context insertion and text editing keep native focus and leave text fields alone", async ({ page }) => {
  const { open, menu, item } = await workspace(page);
  await open(430, 290);
  await item("新建便签").click();
  const text = page.locator(".qk-board-text");
  await expect(text).toBeFocused();
  await text.fill("右键添加");
  // Check the editor leaves native text actions available, then keep the OS menu
  // from consuming the next right click in headless WebKit.
  await page.evaluate(() => {
    window.addEventListener("contextmenu", event => {
      const field = event.target as HTMLTextAreaElement;
      field.dataset.nativeContext = String(!event.defaultPrevented);
      event.preventDefault();
    }, { once: true });
  });
  await text.click({ button: "right" });
  await expect(text).toHaveAttribute("data-native-context", "true");
  await expect(menu).toHaveCount(0);
  await text.press("Escape");
  await open(430, 290);
  await item("编辑文字").click();
  await expect(text).toHaveValue("右键添加");
  await text.fill("完成");
  await text.press("Escape");
  const items = (await exportWhiteboard(page)).elements as Item[];
  expect(items).toHaveLength(3);
  expect(items[2]).toMatchObject({backgroundColor:"#ede2c9",groupIds:items[0]!.groupIds});
  expect(items[1]).toMatchObject({ text: "完成", containerId: items[0]!.id });
  await selectWhiteboardSetting(page, "English");
  await open(430, 290);
  await item("Duplicate").click();
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(6);
});

test("copy failure keeps the selection and a late clipboard read cannot write into the next page", async ({ page }) => {
  const { box, button, open, item } = await workspace(page);
  await button("素材库").click();
  await button("插入便签").click();
  await page.evaluate(() => {
    document.execCommand = () => false;
    Object.defineProperty(navigator, "clipboard", {
      value: {
        readText: () =>
          new Promise(resolve => {
            window.addEventListener("finish-paste", () => resolve("late paste"), { once: true });
          })
      }
    });
  });
  await open(box.width / 2, box.height / 2);
  await item("剪切").click();
  await expect(page.getByRole("alert")).toContainText("无法复制");
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(3);
  await open(220, 250);
  await item("粘贴").click();
  await button("新增页面").click();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-paste")));
  const source = await page.evaluate(() => window.whiteboardDemo!.getScene());
  expect(source.elements).toHaveLength(3);
  expect(source.quirekitPages!.rest[0]!.scene.elements).toEqual([]);
});

test("right-click clipboard works with native paste, and keyboard copy works with the menu", async ({ page }) => {
  const { button, box, item, open } = await workspace(page);
  await button("素材库").click();
  await button("插入便签").click();
  await open(box.width / 2, box.height / 2);
  await item("复制").click();
  await page.keyboard.press("ControlOrMeta+v");
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(6);
  await page.keyboard.press("ControlOrMeta+c");
  await open(230, 180);
  await item("粘贴").click();
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements.length)).toBe(9);
});
