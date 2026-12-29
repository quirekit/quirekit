import { expect, test, type Page } from "@playwright/test";
import { WebSocketServer } from "ws";
import { once } from "node:events";
import { fileURLToPath } from "node:url";

/** @param page - Separate browser storage partition. @param endpoint - Test-owned loopback relay. @param name - Fixture participant. */
async function mount(page: Page, endpoint: string, name: string): Promise<void> {
  await page.goto("/");
  const base = "/@fs" + fileURLToPath(new URL("../../", import.meta.url));
  await page.locator(".qk-board-canvas").waitFor();
  await page.evaluate(
    async ({ base, endpoint, name }) => {
      const { createWhiteboardWorkspace } = await import(
        /* @vite-ignore */ base + "whiteboard-editor/src/controls.ts"
      );
      const { socketTransport: createWhiteboardSocketTransport, drawing: proExtensions } = await import(/* @vite-ignore */ base + "whiteboard-editor/test-support/optional.ts");
      const { createWhiteboardDocument } = await import(/* @vite-ignore */ base + "whiteboard/src/index.ts");
      const owner = document.createElement("div");
      owner.id = "transport";
      owner.style.cssText = "position:fixed;inset:0;z-index:1000;background:white";
      document.body.append(owner);
      const transport = createWhiteboardSocketTransport({ connect: () => new WebSocket(endpoint), participantId: name, name });
      await createWhiteboardWorkspace({ container: owner, document: createWhiteboardDocument("ws-room"), extensions: proExtensions, transport });
    },
    { base, endpoint, name }
  );
  await page.locator("#transport").getByRole("button", { name: "工作坊" }).click();
  await page.locator("#transport").getByRole("button", { name: "加入协作" }).click();
}

test("two isolated browser contexts exchange comments via a real WebSocket and can leave or rejoin after disconnect", async ({
  page,
  browser
}) => {
  const server = new WebSocketServer({ host: "127.0.0.1", port: 0 });
  const peer = await browser.newPage();
  try {
    if (!server.address()) await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("No address");
    const url = "ws://127.0.0.1:" + address.port;
    server.on("connection", (client) =>
      client.on("message", (packet) => {
        for (const other of server.clients) if (other !== client && other.readyState === 1) other.send(packet.toString());
      })
    );
    await mount(page, url, "阿云");
    await mount(peer, url, "小树");
    const input = page.locator("#transport input[aria-label=添加评论]");
    await input.fill("先看第一版");
    await input.press("Enter");
    await expect(peer.getByText("先看第一版")).toBeVisible();
    await expect(peer.getByText(/阿云 ·/)).toBeVisible();
    for (const connection of server.clients) connection.close();
    await expect(page.locator("#transport [data-sharing]")).toHaveCount(0);
    await expect(peer.locator("#transport [data-sharing]")).toHaveCount(0);
    await input.fill("恢复后同步");
    await input.press("Enter");
    await expect(peer.getByText("恢复后同步")).toHaveCount(0);
    for (const p of [page, peer]) await p.locator("#transport").getByRole("button", { name: "加入协作" }).click();
    await expect(peer.getByText("恢复后同步")).toBeVisible();
    await peer.locator("#transport").getByRole("button", { name: "退出协作" }).click();
    await expect.poll(() => server.clients.size).toBe(1);
  } finally {
    await peer.close();
    for (const connection of server.clients) connection.terminate();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
