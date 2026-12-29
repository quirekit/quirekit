import { expect, test, type Page } from "@playwright/test";

/** @param page - Independent tab. */
async function enter(page: Page): Promise<void> {
  await page.getByRole("button", { name: "工作坊", exact: true }).click();
  await page.getByRole("button", { name: "本机协作" }).click();
  await expect(page.locator(".qk-board[data-sharing]")).toHaveCount(1);
}

test("workshop synchronizes scoped comments, preserves an in-progress reply and allows one reversible vote", async ({
  page,
  context
}) => {
  const peer = await context.newPage();
  try {
    await Promise.all([page.goto("/"), peer.goto("/")]);
    for (const x of [220, 510]) {
      await page.getByRole("radio", { name: "矩形", exact: true }).click();
      await page.mouse.move(x, 300);
      await page.mouse.down();
      await page.mouse.move(x + 142, 410, { steps: 3 });
      await page.mouse.up();
    }
    await enter(page);
    const input = page.getByRole("textbox", { name: "添加评论" });
    await input.fill("先看右边这张卡");
    await input.press("Enter");
    await expect(input).toHaveValue("");
    await enter(peer);
    await expect(peer.getByText("先看右边这张卡")).toBeVisible();
    await peer.getByRole("button", { name: "回复", exact: true }).click();
    const reply = peer.getByRole("textbox", { name: "添加评论" });
    await reply.fill("我选这张");
    await page.getByRole("button", { name: "开始投票" }).click();
    await expect(peer.getByText("剩余", { exact: false })).toBeVisible();
    await expect(reply).toHaveValue("我选这张");
    await reply.press("Enter");
    await expect(page.getByText("我选这张")).toBeVisible();
    const first = page.getByRole("button", { name: "投给 矩形 1" });
    await first.click();
    await peer.getByRole("button", { name: "投给 矩形 2" }).click();
    await expect(page.locator(".qk-vote-count")).toHaveText(["1", "1"]);
    await page.getByRole("button", { name: "撤票 矩形 1" }).click();
    await expect(peer.locator(".qk-vote-count")).toHaveText(["0", "1"]);
    await page.getByRole("button", { name: "结束投票" }).click();
    await expect(peer.getByText("投票结果")).toBeVisible();
    await expect(peer.getByRole("button", { name: /投给|撤票/ })).toHaveCount(0);
    await peer.getByRole("button", { name: "标为已解决" }).click();
    await expect(page.getByRole("button", { name: "重新打开" })).toBeVisible();
    await page.getByRole("button", { name: "退出协作" }).click();
    await page.getByRole("button", { name: "保存到本机" }).click();
    await page.waitForFunction(() => localStorage.getItem("quirekit-whiteboard-demo:v1")?.includes("我选这张"));
    await peer.close();
    await page.keyboard.press("Escape");
    await page.reload();
    await page.waitForFunction(() => !!window.whiteboardDemo);

    await page.getByRole("button", { name: "工作坊", exact: true }).click();
    await expect(page.getByText("我选这张")).toBeVisible();
    await expect(page.locator(".qk-vote-count")).toHaveText(["1", "0"]);
    await page.getByRole("button", { name: "定位评论对象" }).click();
    await expect(page.locator(".qk-board-workshop")).toHaveCount(0);
    await expect(page.locator(".qk-board-style")).toBeVisible();
  } finally {
    if (!peer.isClosed()) await peer.close();
  }
});

test("voting expires while the panel is closed and read-only review cannot mutate the stored round", async ({ page }) => {
  await page.clock.install();
  await page.goto("/");
  await page.locator(".qk-board-canvas").waitFor();
  await page
    .locator('input[accept*=".xmind"]')
    .setInputFiles({ name: "poll.md", mimeType: "text/markdown", buffer: Buffer.from("# 方案\n- A\n- B") });
  await page.waitForFunction(() => window.whiteboardDemo!.getPage().scene.elements.length === 8);
  const open = page.getByRole("button", { name: "工作坊", exact: true });
  await open.click();
  await page.getByRole("button", { name: "开始投票" }).click();
  await page.getByRole("button", { name: "投给 A", exact: true }).click();
  await page.getByRole("button", { name: "投给 B", exact: true }).click();
  await expect(page.locator(".qk-vote-count")).toHaveText(["0", "0", "1"]);
  await page.keyboard.press("Escape");
  await page.clock.fastForward(181000);
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  await open.click();
  await expect(page.getByText("投票结果")).toBeVisible();
  await expect(page.locator(".qk-vote-count")).toHaveText(["1", "0", "0"]);
  await expect(page.locator(".qk-board-workshop input")).toHaveCount(0);
  await expect(page.locator(".qk-board-workshop button")).toHaveCount(1);
});
