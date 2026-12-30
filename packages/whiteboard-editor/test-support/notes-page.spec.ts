import { expect, test, type Page } from "@playwright/test";
import { fillPage } from "./vision/page";
import { existsSync } from "node:fs";

const host = "http://127.0.0.1:4789";
const limit = 262144;
test.skip(!existsSync(new URL("../../whiteboard-notes/src/standalone.ts", import.meta.url)), "Optional notes extension absent");
test.use({ serviceWorkers: "block", hasTouch: true });

/** @param page - Fresh app using the real Pi client. @param failAt - One-based transient failure.
 * @returns Wire measurements without storing user images. */
async function vision(page: Page, failAt = 0) {
  const profile = { id: "fixture", label: "Vision", provider: "Test", model: "test", capabilities: { vision: true } };
  const calls: { bytes: number; count: number; outside: boolean }[] = [];
  await page.route(host + "/v1/profiles", route => route.fulfill({
    json: { version: 1, defaultProfileId: profile.id, profiles: [profile] }
  }));
  await page.route(host + "/v1/messages", async route => {
    const body = route.request().postData()!;
    const bytes = Buffer.byteLength(body);
    const prompt = JSON.parse(body).context.messages.flatMap((m: {content: unknown}) => m.content)
      .map((part: {text?: string}) => typeof part === "string" ? part : part.text)
      .find((text?: string) => text?.startsWith('{"objects"'));
    if (!prompt) return route.abort();
    const objects: { n: number; strokes?: number }[] = JSON.parse(prompt).objects;
    const count = objects.reduce((n, item) => n + (item.strokes ?? 1), 0);
    calls.push({ bytes, count, outside: body.includes("OUTSIDE_SCOPE") });
    if (bytes > limit || calls.length === failAt) {
      return route.fulfill({ status: bytes > limit ? 413 : 429, json: { error: { message: "Temporarily unavailable" } } });
    }
    const content = JSON.stringify({ title: "回访", blocks: objects.map(o => ({
      kind: "paragraph", text: o.strokes === 19 ? "周五 14:30" : "回访", sources: [o.n]
    })) });
    const events = [
      { type: "start" }, { type: "text_start", contentIndex: 0 }, { type: "text_end", contentIndex: 0, content },
      { type: "done", reason: "stop", usage: { input: 100, output: 10, cacheRead: 0 } }
    ];
    await route.fulfill({ contentType: "text/event-stream", body: events.map(e => "data: " + JSON.stringify(e) + "\n\n").join("") });
  });
  return calls;
}

for (const copies of [1, 4, 10, 20]) {
  test("keeps the complete " + copies * 31 + "-stroke selection under the host budget", async ({ page }) => {
    const calls = await vision(page);
    const sample = await fillPage(page, host, copies);
    await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
    const panel = page.locator(".qk-board-extension");
    await expect(panel.locator("h1, [role=alert]").first()).toBeVisible({ timeout: 25000 });
    console.log(sample.length, "strokes", JSON.stringify(calls));
    expect(calls.length).toBeGreaterThan(0);
    expect(calls.every(c => !c.outside && c.bytes <= limit)).toBe(true);
    expect(calls.reduce((n, c) => n + c.count, 0)).toBe(sample.length);
    await expect(panel.locator("p")).toHaveCount(copies * 2);
    // Identical text from different regions is still distinct evidence.
    await panel.locator("h1").click();
    await panel.getByRole("button", { name: "定位原迹" }).click();
    const ids = await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!());
    expect([...ids].sort()).toEqual(sample.map(o => o.id).sort());
  });
}

test("retries the failed region without asking for the first one again", async ({ page }) => {
  const calls = await vision(page, 2);
  const sample = await fillPage(page, host, 20);
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  const panel = page.locator(".qk-board-extension");
  await expect(panel.getByRole("alert")).toContainText(/第 2 .*频繁/u, { timeout: 15000 });
  await panel.getByRole("button", { name: "重试" }).click();
  await expect(panel.locator("h1")).toBeVisible({ timeout: 25000 });
  expect(calls[1]!.count).toBe(calls[2]!.count);
  expect(calls.reduce((n, c) => n + c.count, 0) - calls[1]!.count).toBe(sample.length);
});

for (const width of [1120, 390, 320]) {
  test("keeps the entire original visible beside the note and restores the camera at " + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 820 });
    await vision(page);
    const sample = await fillPage(page, host, 1, "page");
    const box = {
      x: Math.max(...sample.map(o => Number(o.x) + Number(o.width))),
      y: Math.max(...sample.map(o => Number(o.y) + Number(o.height)))
    };
    const before = await page.evaluate(() => {
      const api = window.whiteboardDemo!;
      api.restoreViewport!({ point: { x: 150, y: 110 }, k: 1.4 });
      return api.captureView!();
    });
    if (width < 600) {
      await page.getByRole("button", { name: "文件", exact: true }).tap();
      await page.getByRole("menuitem", { name: "AI 整理成笔记", exact: true }).tap();
    } else {
      await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
    }
    const panel = page.locator(".qk-board-extension");
    await expect(panel.locator("h1")).toBeVisible({ timeout: 15000 });
    const visible = () => page.evaluate(box => {
      const root = document.querySelector(".qk-board")!.getBoundingClientRect();
      const pane = document.querySelector(".qk-board-extension")!.getBoundingClientRect();
      const { point, k } = window.whiteboardDemo!.captureView!();
      const right = root.left + root.width / 2 + (box.x - point.x) * k;
      const bottom = root.top + root.height / 2 + (box.y - point.y) * k;
      return right < root.right && bottom < root.bottom && (right < pane.left || bottom < pane.top);
    }, box);
    await expect.poll(visible).toBe(true);
    await page.screenshot({ path: info.outputPath("compare-" + width + ".png") });
    await panel.getByRole("button", { name: "关闭", exact: true }).click();
    const after = await page.evaluate(() => window.whiteboardDemo!.captureView!());
    expect(after.point.x).toBeCloseTo(before.point.x);
    expect(after.point.y).toBeCloseTo(before.point.y);
    expect(after.k).toBeCloseTo(before.k);
  });
}
