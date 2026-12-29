import { expect, test } from "@playwright/test";

test("a fixed writing surface keeps the host anchor through navigation and writing", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  const anchor = { point: { x: 100, y: 60 }, k: 1.2 };
  await page.evaluate(async view => {
    const url = "/extension-case.ts";
    window.extensionCase = await (await import(/* @vite-ignore */ url)).mountCase(true);
    window.extensionCase.editor.restoreViewport?.(view);
    window.extensionCase.editor.focus();
  }, anchor);
  const canvas = page.locator("canvas.qk-board-canvas").last();
  /** @returns The current camera after host updates and user input. */
  const viewport = () => page.evaluate(() => window.extensionCase.editor.getViewport?.());
  await canvas.hover();
  expect(await canvas.evaluate(node => node.dispatchEvent(new WheelEvent("wheel", {
    deltaY: 40, bubbles: true, cancelable: true,
  })))).toBe(true);
  await page.keyboard.press("+");
  await page.keyboard.press("0");
  for (const button of ["middle", "left"] as const) {
    if (button === "left") await page.keyboard.down("Space");
    await page.mouse.move(400, 380);
    await page.mouse.down({ button });
    await page.mouse.move(550, 450, { steps: 5 });
    expect(await viewport()).toEqual(anchor);
    await page.mouse.up({ button });
    await page.keyboard.up("Space");
  }
  expect(await page.evaluate(() => window.extensionCase.editor.commands.setTool("hand"))).toBe(false);
  await page.evaluate(() => window.extensionCase.editor.commands.setBrush("pen"));
  await page.mouse.move(550, 380);
  await page.mouse.down();
  await page.mouse.move(610, 460, { steps: 6 });
  await page.mouse.up();
  expect(await viewport()).toEqual(anchor);
  expect(await page.evaluate(async () => (await window.extensionCase.editor.getScene()).elements)).toHaveLength(1);
});

test.describe("two contacts on a worksheet", () => {
  test.use({ hasTouch: true });
  test("pinching cancels provisional ink and releasing one finger never starts a pan", async ({ page, browserName }) => {
    test.skip(browserName !== "chromium", "Multi-contact injection requires Chromium.");
    await page.goto("/");
    await page.waitForFunction(() => !!window.whiteboardDemo);
    const initial = await page.evaluate(async () => {
      const url = "/extension-case.ts";
      window.extensionCase = await (await import(/* @vite-ignore */ url)).mountCase(true);
      const editor = window.extensionCase.editor;
      editor.restoreViewport?.({ point: { x: 120, y: 125 }, k: 1 });
      editor.commands.setBrush("pen");
      return editor.getViewport?.();
    });
    const client = await page.context().newCDPSession(page);
    const one = { id: 1, x: 310, y: 280 };
    const two = { id: 2, x: 540, y: 320 };
    try {
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [one] });
      await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [one, two] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [one, { ...two, x: 700 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [two] });
      await client.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ ...one, x: 420 }] });
      await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      expect(await page.evaluate(() => window.extensionCase.editor.getViewport?.())).toEqual(initial);
      expect(await page.evaluate(() => window.extensionCase.editor.captureDraft()?.elements)).toEqual([]);
      await page.touchscreen.tap(420, 360);
      expect(await page.evaluate(() => window.extensionCase.editor.captureDraft()?.elements)).toHaveLength(1);
    } finally {
      await client.detach();
    }
  });
});
