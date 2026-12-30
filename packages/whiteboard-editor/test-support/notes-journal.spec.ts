import { expect, test } from "@playwright/test";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { journal } from "./vision/journal";

const host = process.env.QK_WHITEBOARD_VISION_PRESSURE;
const evidence = process.env.QK_JOURNAL_OUTPUT;
test.skip(!host, "Requires an explicit local vision host for synthetic agenda pages");
test.use({ serviceWorkers: "block" });

for (const [name, scale] of [["agenda", 0.9], ["small", 0.24]] as const) {
  test("transcribes a dense two-column " + name + " with one repeated line", async ({ page }) => {
    test.setTimeout(480_000);
    expect(host).toMatch(/^http:\/\/(?:localhost|127\.0\.0\.1):\d+$/u);
    const { elements, answers } = journal(scale);
    const raw = JSON.stringify({ type: "excalidraw", version: 2, source: "quirekit", appState: {}, files: {}, elements });
    if (evidence) {
      await writeFile(join(evidence, name + ".qboard"), raw);
      await writeFile(join(evidence, name + ".key.json"), JSON.stringify(answers));
    }
    await page.addInitScript(url => {
      localStorage.setItem("quirekit.ai.pi-provider-settings.v4", JSON.stringify({
        version: 4, mode: "host", profiles: [], defaultProfileId: "", hostUrl: url
      }));
    }, host);
    await page.goto("/");
    await page.waitForFunction(() => !!window.whiteboardDemo);
    await page.evaluate(async input => { await window.whiteboardDemo!.importScene(input); }, raw);
    const sizes: number[] = [];
    await page.route(host + "/v1/messages", async route => {
      const body = route.request().postData()!;
      sizes.push(Buffer.byteLength(body));
      if (sizes.at(-1)! > 262144 || /周五|开会|回访|09:10/u.test(body)) return route.abort();
      await route.continue();
    });
    const start = Date.now();
    await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
    const panel = page.locator(".qk-board-extension");
    await expect(panel.locator("h1, [role=alert]").first()).toBeVisible({ timeout: 450_000 });
    const elapsed = Date.now() - start;
    if (evidence) await page.screenshot({ path: join(evidence, name + ".png") });
    const rows = await page.evaluate(() => {
      const key = Object.keys(localStorage).find(k => k.startsWith("quirekit.notes."));
      if (!key) return [];
      const { content, links, source } = JSON.parse(localStorage.getItem(key)!);
      return content.content.slice(1).map((block: { attrs: { blockId: string }; content: { text: string }[] }) => ({
        text: block.content.map(node => node.text).join(""),
        ids: links[block.attrs.blockId].map((i: number) => source.items[i - 1].id)
      }));
    });
    console.log(JSON.stringify({ name, strokes: elements.length, sizes, elapsed }));
    if (evidence) await writeFile(join(evidence, name + ".web.json"), JSON.stringify({ sizes, elapsed, rows }));
    expect(sizes.length).toBeGreaterThan(0);
    expect(sizes.every(n => n <= 262144)).toBe(true);
    await expect(panel.locator("h1")).toBeVisible();
    expect(rows).toHaveLength(answers.length);
    for (const [i, expected] of answers.entries()) {
      expect(rows[i]?.ids).toEqual(expected.ids);
      expect.soft(rows[i]?.text.replace(/\s/gu, "").replace("：", ":")).toEqual(expected.text.replaceAll(" ", ""));
    }
  });
}
