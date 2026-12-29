import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { exportWhiteboard } from "./helpers";

test.use({ hasTouch: true, deviceScaleFactor: 2, viewport: { width: 1194, height: 834 } });

/** @param page - Live workspace. @returns Ink thickness in CSS pixels across the last section of each stroke. */
async function ends(page: Page) {
  return page.locator("canvas.qk-board-canvas").evaluate((canvas: HTMLCanvasElement) => {
    const scale = canvas.width / canvas.clientWidth;
    const ctx = canvas.getContext("2d")!;
    return [0, 1, 2, 3].map(index => {
      const x = 350 + index * 120;
      const pixels = ctx.getImageData(x * scale - 20 * scale, 436 * scale, 40 * scale, 1).data;
      let width = 0;
      for (let i = 3; i < pixels.length; i += 4) width += pixels[i]! / 255;
      return width / scale;
    });
  });
}

test("physical lifts and planted stops stay distinct in the canvas, source and exports", async ({ page, browserName }) => {
  test.skip(browserName !== "chromium", "Hardware pressure injection uses Chromium's pen input protocol.");
  await page.goto("/");
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  const box = (await page.locator("canvas.qk-board-canvas").boundingBox())!;
  const pen = await page.context().newCDPSession(page);
  try {
    let stamp = Date.now() / 1000;
    for (const [i, name] of ["毛笔", "钢笔"].entries()) {
      await page.locator(".qk-board-brush [role=combobox]").tap();
      await page.getByRole("option", { name, exact: true }).tap();
      for (const lift of [0, 1]) {
        // Only the last 60 CSS pixels differ. Both releases report zero pressure.
        for (let step = 0; step <= 31; step++) {
          const up = step === 31;
          stamp += 0.009;
          await pen.send("Input.dispatchMouseEvent", {
            type: up ? "mouseReleased" : step ? "mouseMoved" : "mousePressed", pointerType: "pen",
            x: box.x + 350 + (2 * i + lift) * 120, y: box.y + 260 + Math.min(step, 30) * 6,
            force: up ? 0 : lift ? Math.min(0.85, (30 - step) * 0.083 + 0.02) : 0.85,
            tiltX: 24, tiltY: -20, button: "left", buttons: up ? 0 : 1, timestamp: stamp
          });
        }
      }
    }
  } finally {
    await pen.detach();
  }
  await expect.poll(async () => (await ends(page))[3]).toBeGreaterThan(0.4);
  const [stop, lift, down, hairline] = await ends(page);
  expect(stop).toBeGreaterThan(13);
  expect(lift).toBeLessThan(3);
  expect(down).toBeGreaterThan(3);
  expect(hairline).toBeLessThan(2);
  expect(hairline).toBeGreaterThan(0.4);

  const saved = await exportWhiteboard(page);
  expect(saved.elements).toHaveLength(4);
  for (const el of saved.elements) expect(el).toMatchObject({
    simulatePressure: false,
    customData: { quirekitNib: 1, quirekitSpeed: expect.any(Array), quirekitAzimuth: expect.any(Array) }
  });
  const png = await page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).preview.dataUrl);
  const pending = page.waitForEvent("download");
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  await page.getByRole("combobox", { name: "命令菜单" }).fill("导出整页 SVG");
  await page.getByRole("option", { name: "导出整页 SVG", exact: true }).click();
  const svg = await readFile(await (await pending).path(), "utf8");
  expect(svg.match(/<path\b[^>]*d="M[^"]*Q[^"]*Z"/g)).toHaveLength(4);
  expect(svg).not.toMatch(/NaN|Infinity/);
  await page.getByRole("button", { name: "撤销", exact: true }).tap();
  expect((await exportWhiteboard(page)).elements).toEqual(saved.elements.slice(0, 3));
  await page.evaluate(data => window.whiteboardDemo!.importScene(data), JSON.stringify(saved));
  expect((await exportWhiteboard(page)).elements).toEqual(saved.elements);
  expect(await page.evaluate(async () => (await window.whiteboardDemo!.snapshot()).preview.dataUrl)).toBe(png);
});
