import { expect, test } from "@playwright/test";

for (const width of [320, 390]) {
  test.describe("workshop sheet at " + width, () => {
    test.use({ viewport: { width, height: width === 320 ? 568 : 844 }, hasTouch: true, isMobile: true });
    test("touch sheet meets all three edges and keeps long choices, counts and stop control reachable", async ({ page }) => {
      await page.goto("/");
      await page.locator(".qk-board-canvas").waitFor();
      const name = "让每一位协作者更容易找到评论";
      const source =
        "# 版本目标\n- " + name + "\n- 缩短首次打开文档的等待时间\n- " + "test".repeat(12) + "\n- 画笔\n- 评审\n- 发布";
      await page
        .locator('input[accept*=".xmind"]')
        .setInputFiles({ name: "ideas.md", mimeType: "text/markdown", buffer: Buffer.from(source) });
      await page.waitForFunction(() => window.whiteboardDemo!.getPage().scene.elements.length === 20);
      await page.getByRole("button", { name: "文件", exact: true }).tap();
      await page.getByRole("menuitem", { name: "工作坊" }).tap();
      const drawer = page.getByRole("dialog", { name: "工作坊" });
      const centers = await drawer.evaluate((dialog) =>
        Array.from(dialog.querySelectorAll("h2,button"))
          .slice(0, 3)
          .map((element) => {
            const r = element.getBoundingClientRect();
            return (r.top + r.bottom) / 2;
          })
      );
      expect(centers).toHaveLength(3);
      expect(Math.max(...centers) - Math.min(...centers)).toBeLessThan(1);
      await drawer.getByRole("button", { name: "开始投票" }).tap();
      await expect(drawer.locator("[data-ballot]")).toHaveCount(7);
      await drawer.locator("[data-ballot] canvas").first().tap();
      await expect(drawer.locator("[data-selected] .qk-vote-count")).toHaveText("1", { timeout: 1500 });
      await drawer.getByRole("button", { name: "投给 " + name }).tap();
      await expect(drawer.locator("[data-selected] .qk-vote-label")).toHaveText(name);
      await expect(drawer.locator("[data-selected] .qk-vote-count")).toHaveText("1");
      await expect
        .poll(() =>
          drawer.evaluate((el) => {
            const r = el.getBoundingClientRect();
            return Math.max(Math.abs(r.left), Math.abs(r.right - innerWidth), Math.abs(r.bottom - innerHeight));
          })
        )
        .toBeLessThan(1);
      expect(
        await drawer.locator(".qk-vote-label,.qk-vote-count,[data-ballot]").evaluateAll((items) =>
          items.every((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.left >= 0 &&
              r.right <= innerWidth &&
              el.scrollWidth <= el.clientWidth + 1 &&
              el.scrollHeight <= el.clientHeight + 1
            );
          })
        )
      ).toBe(true);
      await drawer.locator("[data-ballot]").last().scrollIntoViewIfNeeded();
      await expect(drawer.getByRole("button", { name: "结束投票" })).toBeInViewport({ ratio: 1 });
      await expect(drawer.getByRole("button", { name: "关闭", exact: true })).toBeInViewport({ ratio: 1 });
      await drawer.getByRole("button", { name: "结束投票" }).tap();
      await expect(drawer.getByText("投票结果")).toBeVisible();
      await drawer.getByRole("button", { name: "关闭", exact: true }).tap();
      await expect(drawer).toHaveCount(0);
    });
  });
}

test("moving an unfinished comment between a desktop panel and a phone drawer never loses the draft", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "工作坊", exact: true }).click();
  const draft = page.getByRole("textbox", { name: "添加评论" });
  await draft.fill("待补充的评论");
  for (const [width, height] of [[320, 568], [390, 844], [1024, 768]] as const) {
    await page.setViewportSize({ width, height });
    const host = width <= 680 ? page.getByRole("dialog", { name: "工作坊" }) : page.locator(".qk-board-panel");
    await expect(host.getByRole("textbox")).toHaveValue("待补充的评论", { timeout: 3000 });
    await expect(host.getByRole("button", { name: "关闭", exact: true })).toBeInViewport({ ratio: 1 });
  }
  await draft.press("Enter");
  await expect(page.getByText("待补充的评论", { exact: true })).toHaveCount(1);
});
