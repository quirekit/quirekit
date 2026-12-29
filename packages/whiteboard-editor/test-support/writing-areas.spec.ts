import { expect, test } from "@playwright/test";

test("only the starting cell receives ink, including live caps, history and portable exports", async ({ page }) => {
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(async () => {
    const url = "/extension-case.ts";
    window.extensionCase = await (await import(/* @vite-ignore */ url)).mountCase(true, true);
    const { editor } = window.extensionCase;
    editor.restoreViewport?.({ point: { x: 0, y: 0 }, k: 1 });
    editor.commands.setBrush("pen");
    editor.commands.setStrokeWidth(20);
  });
  const canvas = page.locator("canvas.qk-board-canvas").last();
  const box = (await canvas.boundingBox())!;
  const x = box.x + box.width / 2, y = box.y + box.height / 2;
  // Starting below the grid must not create ink, even when dragging back into a cell.
  await page.mouse.move(x - 40, y + 90);
  await page.mouse.down();
  await page.mouse.move(x - 40, y, { steps: 5 });
  await page.mouse.up();
  expect(await page.evaluate(() => window.extensionCase.eventLog)).toEqual([]);
  await page.mouse.down();
  await page.mouse.move(x + 40, y, { steps: 6 });
  await page.mouse.move(x - 40, y + 35);
  /** @returns Coverage to the left, in the next cell and on the way back. */
  const pixels = () => canvas.evaluate((node: HTMLCanvasElement) => {
    const ctx = node.getContext("2d")!;
    const cx = node.width / 2, cy = node.height / 2;
    return [[-2, 0], [2, 0], [-40, 35]].map(([dx, dy]) => ctx.getImageData(cx + dx!, cy + dy!, 1, 1).data[3]);
  });
  await expect.poll(pixels).toEqual([255, 0, 0]);
  await page.mouse.up();
  expect(await page.evaluate(() => window.extensionCase.eventLog)).toEqual(["strokeStart", "transaction", "strokeEnd"]);
  await expect.poll(pixels).toEqual([255, 0, 0]);
  await page.evaluate(() => window.extensionCase.editor.commands.undo());
  await expect.poll(pixels).toEqual([0, 0, 0]);
  await page.evaluate(() => window.extensionCase.editor.commands.redo());
  await expect.poll(pixels).toEqual([255, 0, 0]);
  const result = await page.evaluate(async () => {
    const { saved, png, svg } = await window.extensionCase.reopen();
    const edges = [];
    for (const src of [png, svg]) {
      const img = new Image();
      img.src = src;
      await img.decode();
      const surface = document.createElement("canvas");
      const w = surface.width = img.width, h = surface.height = img.height;
      const ctx = surface.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const data = ctx.getImageData(0, 0, w, h).data;
      // A clipped round cap ends in a straight vertical wall, even without the worksheet installed.
      const rows = [];
      for (let y = 0; y < h; y++) {
        for (let x = w - 1; x >= 0; x--) {
          const i = (y * w + x) * 4;
          if (data[i + 3]! > 128 && data[i]! < 100) {
            rows.push(x);
            break;
          }
        }
      }
      edges.push({ rows: rows.length, spread: Math.max(...rows) - Math.min(...rows) });
    }
    return { saved: saved.elements, edges };
  });
  expect(result.saved).toHaveLength(1);
  const item = result.saved[0]!;
  expect(Number(item.x) + Number(item.width)).toBeCloseTo(0);
  for (const edge of result.edges) {
    expect(edge.rows).toBeGreaterThan(5);
    expect(edge.spread).toBeLessThanOrEqual(1);
  }
});
