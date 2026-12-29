import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";

/** @param page - Standalone desktop editor. @param x - Position of the new ink. */
async function draw(page: Page, x: number): Promise<void> {
  await page.getByRole("radio", { name: "画笔", exact: true }).click();
  await page.mouse.move(x, 380);
  await page.mouse.down();
  await page.mouse.move(x + 80, 420, { steps: 10 });
  await page.mouse.up();
}

/** @param guest - A connected visitor in another browser context.
 * @returns Element types in the actual downloaded source, including any tombstones.
 */
async function downloadedTypes(guest: Page): Promise<string[]> {
  const receive = guest.waitForEvent("download");
  await guest.getByRole("button", { name: "下载源文件" }).click();
  const data = await readFile(await (await receive).path(), "utf-8");
  return JSON.parse(data).elements.map((item: { type: string }) => item.type);
}

test("encrypted editor and late viewer share live ink without exposing personal drafts", async ({ page, browser }) => {
  const editor = await browser.newPage(),
    viewer = await browser.newPage();
  const wire: string[] = [];
  page.on("websocket", (ws) => {
    if (ws.url().endsWith("/board-room")) ws.on("framesent", ({ payload }) => wire.push(payload.toString()));
  });
  try {
    await page.goto("/");
    await draw(page, 280);
    const count = () => page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements.length);
    await page.getByRole("button", { name: "分享", exact: true }).click();
    await page.getByRole("button", { name: "创建分享链接" }).click();
    const edit = await page.getByLabel("可编辑链接", { exact: true }).inputValue();
    const view = await page.getByLabel("仅查看链接", { exact: true }).inputValue();
    expect(edit).not.toBe(view);
    expect(wire.join("")).not.toContain(edit.split(".").at(-1));
    expect(wire.join("")).not.toContain("freedraw");
    await editor.goto(edit);
    for (const width of [320, 390, 820]) {
      await editor.setViewportSize({ width, height: 920 });
      await expect(editor.getByText("可编辑", { exact: true })).toBeInViewport({ ratio: 1 });
      await expect(editor.getByRole("button", { name: "退出", exact: true })).toBeInViewport({ ratio: 1 });
    }
    await draw(editor, 510);
    await expect.poll(count).toBe(2);
    await viewer.goto(view.slice(0, -1) + (view.endsWith("a") ? "b" : "a"));
    await expect(viewer.getByText("邀请已失效或无法连接")).toBeVisible();
    await viewer.goto("about:blank");
    await viewer.goto(view);
    await expect(viewer.locator(".qk-board[data-readonly]")).toBeVisible();
    await viewer.setViewportSize({ width: 820, height: 980 });
    await expect(viewer.getByText("仅查看", { exact: true })).toBeInViewport({ ratio: 1 });
    await expect(viewer.getByRole("radio", { name: "画笔", exact: true })).toHaveCount(0);
    // Even a read-only client that ignores the toolbar must be denied by the room service.
    expect(
      await viewer.evaluate(async () => {
        const [id, access] = location.hash.slice(7).split(".");
        return await new Promise<number>((resolve) => {
          const socket = new WebSocket("ws://" + location.host + "/board-room");
          socket.onopen = () => socket.send(JSON.stringify({ id, access }));
          socket.onmessage = (event) => {
            if (event.data === "ready") socket.send(Uint8Array.of(1, ...new Uint8Array(30)));
          };
          socket.onclose = (event) => resolve(event.code);
        });
      })
    ).toBe(1008);
    // Catch up on the late join, then independently verify delivery of a new live edit.
    await expect.poll(() => downloadedTypes(viewer)).toEqual(["freedraw", "freedraw"]);
    await page.keyboard.press("Escape");
    await draw(page, 720);
    await expect.poll(count).toBe(3);
    await expect.poll(() => downloadedTypes(viewer)).toEqual(["freedraw", "freedraw", "freedraw"]);
    expect(await viewer.evaluate(() => localStorage.getItem("quirekit-whiteboard-demo:v1"))).toBeNull();
    await page.getByRole("button", { name: "管理分享" }).click();
    await page.getByRole("button", { name: "结束分享" }).click();
    await expect(editor.getByText("连接已断开", { exact: true })).toBeVisible();
    await viewer.reload();
    await expect(viewer.getByText("邀请已失效或无法连接")).toBeVisible();
    await viewer.getByRole("button", { name: "返回个人白板" }).click();
    await expect(viewer.locator(".qk-board")).toBeVisible();
    await expect.poll(() => viewer.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements.length)).toBe(0);
  } finally {
    await editor.close();
    await viewer.close();
  }
});

test("a guest never downloads deleted content from the initial scene or subsequent updates", async ({ page, browser }) => {
  const guest = await browser.newPage();
  try {
    await page.goto("/");
    await page.locator(".qk-board-canvas").waitFor();
    const scene = {
      type: "excalidraw",
      version: 2,
      source: "local",
      appState: {},
      files: {},
      elements: [
        {
          id: "removed",
          type: "rectangle",
          x: 10,
          y: 50,
          width: 90,
          height: 60,
          angle: 0,
          strokeWidth: 1,
          strokeColor: "#111111",
          opacity: 100,
          version: 2,
          versionNonce: 2,
          groupIds: [],
          isDeleted: true,
          customData: { memo: "private-deleted-value" }
        }
      ]
    };
    await page.locator('input[type=file][accept*="excalidraw"]').setInputFiles({
      name: "edited.excalidraw",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(scene))
    });
    await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements[0]?.id)).toBe("removed");
    await page.getByRole("button", { name: "分享", exact: true }).click();
    await page.getByRole("button", { name: "创建分享链接" }).click();
    const url = await page.getByLabel("仅查看链接", { exact: true }).inputValue();
    await page.keyboard.press("Escape");
    await draw(page, 420);
    await guest.goto(url);
    await expect(guest.getByText("仅查看", { exact: true })).toBeVisible();
    await expect.poll(() => downloadedTypes(guest)).toEqual(["freedraw"]);
  } finally {
    await guest.close();
  }
});
