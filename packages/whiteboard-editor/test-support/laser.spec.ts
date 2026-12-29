import { expect, test, type Locator } from "@playwright/test";

/** @param trail - Local presentation layer. @returns The center of the curve and alpha at its sampled bend. */
async function bend(trail: Locator) {
  return trail.evaluate(node => {
    const canvas = node as HTMLCanvasElement;
    const scale = canvas.width / canvas.clientWidth;
    const ctx = canvas.getContext("2d")!;
    const column = (x: number) => {
      const pixels = ctx.getImageData(Math.round(x*scale), 180*scale, 1, 130*scale).data;
      let max = 0, y = 0;
      for (let i = 3; i < pixels.length; i += 4) {
        if (pixels[i]! <= max) continue;
        max = pixels[i]!;
        y = 180 + (i - 3) / (4*scale);
      }
      return { max, y };
    };
    return { mid: column(260), before: column(315), joint: column(320), after: column(325) };
  });
}

test("sparse laser events form one smooth stroke with no dark knots, then retract without marking the page", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", {name:"激光笔"}).click();
  const canvas = page.locator(".qk-board-canvas"), trail = page.locator(".qk-board-trail");
  const {x,y} = (await canvas.boundingBox())!;
  const before = await page.evaluate(() => window.whiteboardDemo!.snapshot());
  // Freeze the event clock to inspect the bend during its full-width phase independently of machine load.
  await page.clock.install({time:new Date("2026-12-26T08:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-26T08:00:10Z"));
  await page.mouse.move(x+200,y+320);
  await page.mouse.down();
  await page.clock.runFor(80);
  await page.mouse.move(x+320,y+200);
  await page.clock.runFor(80);
  await page.mouse.move(x+440,y+320);
  await page.mouse.up();
  await page.clock.runFor(180);
  const sample = await bend(trail);
  expect(sample.mid.max).toBeGreaterThan(80);
  expect(sample.mid.y).toBeGreaterThan(230);
  expect(sample.mid.y).toBeLessThan(253);
  expect(sample.joint.max).toBeGreaterThan(90);
  expect(Math.abs(sample.joint.max - (sample.before.max + sample.after.max) / 2)).toBeLessThan(12);
  // The start has passed its 900 ms lifetime. The tip is still visible.
  await page.clock.runFor(640);
  expect((await bend(trail)).mid.max).toBe(0);
  await expect(trail).toBeVisible();
  await page.clock.runFor(120);
  await expect(trail).toBeHidden();
  await expect(page.getByRole("button",{name:"撤销",exact:true})).toBeDisabled();
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshot())).toEqual(before);
});

/** @param trail - The live overlay. @returns Optical center and coverage at each interior column of the horizontal stroke. */
async function traceProfile(trail: Locator) {
  return trail.evaluate(node => {
    const canvas = node as HTMLCanvasElement;
    const scale = canvas.width / canvas.clientWidth;
    const pixels = canvas.getContext("2d")!.getImageData(260 * scale, 294 * scale, 200 * scale, 32 * scale);
    return Array.from({ length: pixels.width }, (_, x) => {
      let sum = 0, moment = 0;
      for (let y = 0; y < pixels.height; y++) {
        const alpha = pixels.data[4 * (x + y * pixels.width) + 3]!;
        sum += alpha;
        moment += (y + 0.5) * alpha;
      }
      return { center: moment / (sum || 1) / scale - 16, width: sum / scale / 255 };
    });
  });
}

test("irregular movement filters alternating jitter while drawing and fades from the start", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", {name:"激光笔"}).click();
  const trail = page.locator(".qk-board-trail");
  const { x, y } = (await page.locator(".qk-board-canvas").boundingBox())!;
  await page.clock.install({time:new Date("2026-12-26T08:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-26T08:00:10Z"));
  await page.mouse.move(x + 200, y + 310);
  await page.mouse.down();
  for (let i = 1; i <= 32; i++) {
    await page.clock.runFor(i % 2 ? 7 : 12);
    await page.mouse.move(x + 200 + i * 10 + (i % 4 === 0 ? 2 : 0), y + 310 + (i % 2 ? -4 : 4));
  }
  await page.clock.runFor(20);
  const profile = await traceProfile(trail);
  expect(Math.max(...profile.map(p => Math.abs(p.center)))).toBeLessThan(1);
  expect(Math.min(...profile.map(p => p.width))).toBeGreaterThan(3);
  expect(Math.max(...profile.map(p => p.width)) - Math.min(...profile.map(p => p.width))).toBeLessThan(0.6);
  await page.mouse.up();
  // Compare the two ends across the entire fade. Individual coverage values
  // are quantized by the rasterizer, so compare the trend over multiple frames.
  await page.clock.runFor(340);
  let previous = profile;
  for (let i = 0; i < 5; i++) {
    await page.clock.runFor(40);
    const fading = await traceProfile(trail);
    expect(fading[0]!.width).toBeGreaterThan(0);
    expect(fading[0]!.width).toBeLessThan(fading.at(-1)!.width);
    expect(fading[0]!.width).toBeLessThanOrEqual(previous[0]!.width);
    expect(previous[0]!.width - fading[0]!.width).toBeLessThan(1);
    previous = fading;
  }
  expect(previous.at(-1)!.width - previous[0]!.width).toBeGreaterThan(1);
  await page.clock.runFor(500);
  await expect(trail).toBeHidden();
});

test("reversing a laser stroke leaves no seam and lifting a stationary tip does not flash", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", {name:"激光笔"}).click();
  const trail = page.locator(".qk-board-trail");
  const { x, y } = (await page.locator(".qk-board-canvas").boundingBox())!;
  await page.clock.install({time:new Date("2026-12-26T08:00:00Z")});
  await page.clock.pauseAt(new Date("2026-12-26T08:00:10Z"));
  await page.mouse.move(x + 210, y + 310);
  await page.mouse.down();
  await page.mouse.move(x + 460, y + 310);
  await page.mouse.move(x + 210, y + 310);
  await page.clock.runFor(32);
  const profile = await traceProfile(trail);
  expect(Math.min(...profile.map(p => p.width))).toBeGreaterThan(3);
  await page.clock.runFor(970);
  await expect(trail).toBeVisible();
  expect((await traceProfile(trail)).every(p => p.width === 0)).toBe(true);
  await page.mouse.up();
  await page.clock.runFor(32);
  expect(await trail.isHidden()).toBe(true);
});
