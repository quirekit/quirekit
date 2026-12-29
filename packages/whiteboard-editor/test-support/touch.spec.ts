import { expect, test } from "@playwright/test";
import { selectWhiteboardSetting } from "./helpers";

test.use({ isMobile: true, hasTouch: true, viewport: { width: 390, height: 844 } });

test("a diagonal touch drag can leave the gallery without waiting for a long press", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "文件", exact: true }).tap();
  await page.getByRole("menuitem", { name: "素材库", exact: true }).tap();
  const tile = page.getByRole("button", { name: "插入薄荷绿便签" });
  const box = (await tile.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  try {
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: x - 32, y: y - 35 }] });
    await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 105, y: 286 }] });
    await expect(page.locator(".qk-board-placement")).toBeVisible();
    await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect(page.locator(".qk-board-gallery")).toHaveCount(0);
    const items = await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements);
    expect(items).toHaveLength(3);
    expect(items?.[1]?.text).toBe("别忘了");
  } finally {
    await client.detach();
  }
});

test("swiping browses the library, holding lifts a sticker and cancellation restores the scroll position", async ({ page }) => {
  await page.goto("/");
  await selectWhiteboardSetting(page, "深色");
  await page.getByRole("button", { name: "文件", exact: true }).tap();
  await page.getByRole("menuitem", { name: "素材库", exact: true }).tap();
  const gallery = page.locator(".qk-board-gallery");
  const grid = gallery.locator(".qk-board-grid");
  const client = await page.context().newCDPSession(page);
  /** @param type - Native touch phase. @param x - Client x. @param y - Client y. */
  async function touch(type: "touchStart" | "touchMove" | "touchCancel", x?: number, y?: number): Promise<void> {
    await client.send("Input.dispatchTouchEvent", { type, touchPoints: x === undefined ? [] : [{ x, y: y! }] });
  }
  try {
    // Vertical movement before the hold threshold must keep native scrolling and never insert.
    const start = (await grid.boundingBox())!;
    await touch("touchStart", start.x + 55, start.y + 215);
    await touch("touchMove", start.x + 55, start.y + 170);
    await touch("touchMove", start.x + 55, start.y + 80);
    await touch("touchCancel");
    await expect.poll(() => grid.evaluate(el => el.scrollTop)).toBeGreaterThan(0);
    await expect(page.locator(".qk-board-placement")).toHaveCount(0);
    // The compact panel temporarily yields its screen area to the live placement preview.
    const initial = await grid.evaluate(el => el.scrollTop);
    const tile = grid.locator(".qk-board-tile").nth(9);
    await tile.scrollIntoViewIfNeeded();
    const box = (await tile.boundingBox())!,
      offset = await grid.evaluate(el => el.scrollTop);
    expect(offset).toBeGreaterThanOrEqual(initial);
    await touch("touchStart", box.x + box.width / 2, box.y + box.height / 2);
    await expect(gallery).toHaveCSS("opacity", "0");
    await touch("touchMove", 205, 402);
    await expect(page.locator(".qk-board-placement")).toBeVisible();
    await touch("touchCancel");
    await expect(gallery).toHaveCSS("opacity", "1");
    await expect(page.locator(".qk-board-placement")).toHaveCount(0);
    expect(await grid.evaluate(el => el.scrollTop)).toBe(offset);
    expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
    await page.screenshot({ path: test.info().outputPath("touch-library-dark.png") });
  } finally {
    await client.detach();
  }
});

test("a still press opens canvas actions without swallowing a moving gesture or a drawing stroke", async ({ page }) => {
  await page.goto("/");
  await selectWhiteboardSetting(page, "深色");
  const canvas = page.locator(".qk-board-canvas"),
    menu = page.getByRole("menu");
  const box = (await canvas.boundingBox())!;
  const client = await page.context().newCDPSession(page);
  try {
    const touch = (type: "touchStart" | "touchMove" | "touchEnd", x: number) =>
      client.send("Input.dispatchTouchEvent", { type, touchPoints: type === "touchEnd" ? [] : [{ x, y: box.y + 225 }] });
    await touch("touchStart", 310);
    await expect(menu).toBeVisible();
    await touch("touchEnd", 310);
    await expect(menu).toBeInViewport({ ratio: 1 });
    await menu.getByRole("menuitem", { name: "新建便签" }).tap();
    const text = page.locator(".qk-board-text");
    await text.fill("移动测试");
    await text.press("Escape");
    await touch("touchStart", 310);
    await touch("touchMove", 160);
    await page.waitForTimeout(600);
    await expect(menu).toHaveCount(0);
    await touch("touchEnd", 160);
    await page.getByRole("radio", { name: "画笔" }).tap();
    await touch("touchStart", 75);
    await page.waitForTimeout(600);
    await expect(menu).toHaveCount(0);
    await touch("touchMove", 200);
    await touch("touchEnd", 200);
    const items = await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements);
    expect(items?.[0]?.x).toBeCloseTo(160 - 106, 0);
    expect(items?.at(-1)?.type).toBe("freedraw");
  } finally {
    await client.detach();
  }
});

test("the overview grip reorders vertically without leaving the current page on a phone", async ({ page }) => {
  await page.goto("/");
  const button=(name:string)=>page.getByRole("button",{name,exact:true});
  await expect(button("页面总览")).toBeVisible();
  const first=await page.evaluate(()=>window.whiteboardDemo!.getPage());
  for(let i=0;i<3;i++){
    await button("页面总览").tap();
    await button("新增页面").tap();
  }
  const current=await page.evaluate(()=>window.whiteboardDemo!.getPage());
  await button("页面总览").tap();
  const tiles=page.locator(".qk-board-pages-grid .qk-board-page");
  const grip=(await tiles.first().locator(".qk-board-page-grip").boundingBox())!;
  const end=(await tiles.nth(2).boundingBox())!;
  const client = await page.context().newCDPSession(page);
  try {
    await client.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:grip.x+10,y:grip.y+10}]});
    await client.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:end.x+30,y:end.y+40}]});
    await expect(tiles.nth(2)).toHaveAttribute("data-insert","after");
    await client.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await expect(tiles).toHaveCount(4);
    await expect(tiles.nth(3)).toHaveAttribute("aria-current","true");
    const scene=await page.evaluate(()=>window.whiteboardDemo!.captureDraft());
    expect(scene!.quirekitPages!.rest[1]!.id).toEqual(first.id);
    expect(await page.evaluate(()=>window.whiteboardDemo!.getPage())).toEqual(current);
  } finally {
    await client.detach();
  }
});
