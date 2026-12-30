import { expect, test } from "@playwright/test";
import { fillPage } from "./vision/page";

const host = process.env.QK_WHITEBOARD_VISION_PRESSURE;
test.skip(!host, "Explicit opt-in for multi-request live handwriting evaluation");
test.use({ serviceWorkers: "block" });

for (const copies of [1, 4, 10, 20]) {
  test("reads every one of " + copies * 31 + " strokes without losing repeated appointments", async ({ page }) => {
    test.setTimeout(600_000);
    expect(host).toMatch(/^http:\/\/(?:127\.0\.0\.1|localhost):\d+$/u);
    const sample = await fillPage(page, host!, copies, "page");
    const sizes: number[] = [];
    await page.route(host + "/v1/messages", async route => {
      const body = route.request().postData()!;
      sizes.push(Buffer.byteLength(body));
      if (sizes.at(-1)! > 262144 || /OUTSIDE_SCOPE|周五|14:30|回访/u.test(body)) return route.abort();
      await route.continue();
    });
    const start = Date.now();
    await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
    const panel = page.locator(".qk-board-extension");
    await expect(panel.locator("h1, [role=alert]").first()).toBeVisible({ timeout: 560_000 });
    const lines = await panel.locator("p").allInnerTexts();
    const citations = await page.evaluate(() => {
      const key = Object.keys(localStorage).find(k => k.startsWith("quirekit.notes."));
      if (!key) return [];
      const { content, links, source } = JSON.parse(localStorage.getItem(key)!);
      return content.content.slice(1).map((p: { attrs: { blockId: string }; content: { text: string }[] }) => ({
        text: p.content.map(t => t.text).join("").replace(/\s/gu, "").replace("：", ":"),
        ids: links[p.attrs.blockId].map((i: number) => source.items[i - 1].id).sort()
      }));
    });
    console.log(JSON.stringify({ strokes: sample.length, sizes, ms: Date.now() - start, lines, citations }));
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every(bytes => bytes <= 262144)).toBe(true);
    expect(lines.filter(text => text.includes("回访"))).toHaveLength(copies);
    expect(citations).toHaveLength(copies * 2);
    for (let i = 0; i < copies; i++) {
      const group = sample.slice(i * 31, i * 31 + 31).map(o => o.id);
      expect(citations[i * 2]?.ids).toEqual(group.slice(0, 19).sort());
      expect(citations[i * 2 + 1]?.ids).toEqual(group.slice(19).sort());
      expect(citations).toContainEqual({ text: "周五14:30", ids: group.slice(0, 19).sort() });
      expect(citations).toContainEqual({ text: "回访", ids: group.slice(19).sort() });
    }
  });
}
