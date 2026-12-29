import { test, expect } from "@playwright/test";
import { exportWhiteboard } from "./helpers";
import type { Item } from "../src/board/model/types";

test("a loop arrow previews the actual curve, saves both endpoints and can be selected on the bend", async ({ page }) => {
  await page.goto("/");
  const arrow = page.getByRole("radio", { name: "箭头", exact: true });
  await arrow.click();
  const loop = page.getByRole("button", { name: "卷曲箭头", exact: true });
  await loop.click();
  const canvas = page.locator(".qk-board-canvas");
  const box = (await canvas.boundingBox())!;
  // Use the sample's chord at twice its size. The center of the upper bend must show before release.
  await page.mouse.move(box.x + 310, box.y + 300);
  await page.mouse.down();
  await page.mouse.move(box.x + 588, box.y + 390, { steps: 12 });
  await expect
    .poll(() =>
      canvas.evaluate(el => {
        const c = el as HTMLCanvasElement;
        const pixels = c.getContext("2d")!.getImageData(385, 247, 55, 22).data;
        return pixels.some((value, index) => index % 4 === 3 && value > 160);
      })
    )
    .toBe(true);
  await page.mouse.up();
  const [item] = (await exportWhiteboard(page)).elements as Item[];
  expect(item).toMatchObject({ type: "arrow", x: 310, y: 300, roundness: { type: 2 }, endArrowhead: "arrow" });
  expect(item!.points).toHaveLength(11);
  expect((item!.points as number[][]).at(-1)).toEqual([278, 90]);
  await canvas.click({ position: { x: 120, y: 300 } });
  await canvas.click({ position: { x: 430, y: 254 } });
  await expect(page.getByRole("button", { name: "创建副本" })).toBeVisible();
  await page.getByRole("button", { name: "撤销" }).click();
  expect((await exportWhiteboard(page)).elements).toEqual([]);
  await arrow.click();
  await expect(loop).toHaveAttribute("aria-pressed", "true");
});

test("picnic arrows and flourish are searchable editable artwork", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  for (const name of ["卷曲箭头", "回旋箭头", "手绘圈线"]) {
    await button("素材库").click();
    await button("标注").click();
    await page.getByPlaceholder("搜索素材").fill("卷卷");
    await button("插入" + name).click();
  }
  const items = (await exportWhiteboard(page)).elements as Item[];
  expect(items.map(item => [item.type, item.strokeColor, (item.points as number[][]).length])).toEqual([
    ["arrow", "#436ca6", 11],
    ["arrow", "#d97049", 11],
    ["freedraw", "#1b805e", 7]
  ]);
});

test("a single arrow exposes native endpoints and a draggable curve handle without a resize rectangle", async ({ page }) => {
  await page.goto("/");
  const start = (await page.locator(".qk-board-canvas").boundingBox())!;
  /** @param x - Start X. @param y - Start Y. @param dx - Horizontal travel. @param dy - Vertical travel. */
  async function drag(x: number, y: number, dx: number, dy: number) {
    await page.mouse.move(start.x + x, start.y + y);
    await page.mouse.down();
    await page.mouse.move(start.x + x + dx, start.y + y + dy, { steps: 8 });
    await page.mouse.up();
  }
  await page.getByRole("radio", { name: "箭头", exact: true }).click();
  await drag(310, 310, 300, 0);
  await expect(page.locator(".qk-board-handles")).toBeHidden();
  await drag(460, 310, 0, -75);
  const read = () => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements[0]!);
  const curved = await read();
  expect(curved.points).toEqual([
    [0, 0],
    [150, -150],
    [300, 0]
  ]);
  // The actual painted curve and the grip must share the same midpoint, even after deselecting.
  await page.keyboard.press("Escape");
  await page.mouse.click(start.x + 460, start.y + 235);
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual([curved.id]);
  await drag(610, 310, 35, 55);
  expect((await read()).points).toEqual([
    [0, 0],
    [150, -150],
    [335, 55]
  ]);
  await page.keyboard.press("ControlOrMeta+z");
  expect((await read()).points).toEqual(curved.points);
  await page.locator(".qk-board-connector button").first().click();
  await page.getByRole("option", { name: "直线", exact: true }).click();
  expect((await read()).points).toEqual([
    [0, 0],
    [300, 0]
  ]);
  const choices = page.locator(".qk-board-connector button");
  await choices.nth(1).click();
  await page.getByRole("option", { name: "虚线", exact: true }).click();
  await choices.nth(2).click();
  await page.getByRole("option", { name: "双向", exact: true }).click();
  expect(await read()).toMatchObject({ strokeStyle: "dashed", startArrowhead: "arrow", endArrowhead: "arrow" });
});
