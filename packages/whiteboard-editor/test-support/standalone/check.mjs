import { spawn } from "node:child_process";
import { once } from "node:events";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import { chromium, expect } from "@playwright/test";
import { checkAssistantRecovery } from "./assistant.mjs";

const cwd = process.env.QK_BOARD_TEST_DIR || fileURLToPath(new URL("../../dist-standalone", import.meta.url));
const browser = await chromium.launch();
const server = spawn(process.execPath, ["server.cjs"], {
  cwd,
  env: { ...process.env, QK_BOARD_HOST: "127.0.0.1", QK_BOARD_PORT: "0", QK_BOARD_TLS_CERT: "", QK_BOARD_TLS_KEY: "" },
  stdio: ["ignore", "pipe", "inherit"]
});
try {
  const messages = createInterface({ input: server.stdout });
  const [line] = await once(messages, "line", { signal: AbortSignal.timeout(10000) });
  const address = new URL(line.split(" ")[1]).href;
  expect((await fetch(address + "server.cjs")).status).toBe(404);
  const page = await browser.newPage({ viewport: { width: 1024, height: 768 }, hasTouch: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(address);
  await page.locator(".qk-board").waitFor();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  expect(
    await page.evaluate(async () => {
      const names = await caches.keys();
      const files = await (await caches.open(names.find((n) => n.startsWith("qk-board-")))).keys();
      return (
        ["index.html", "board.webmanifest", "board-192.png", "board-512.png"].every((name) =>
          files.some((f) => f.url.endsWith("/" + name))
        ) && files.every((f) => !f.url.includes("board-room"))
      );
    })
  ).toBe(true);
  await page.context().setOffline(true);
  await page.reload();
  await page.getByRole("radio", { name: "画笔", exact: true }).tap();
  await page.locator(".qk-board-brush [role=combobox]").tap();
  await page.getByRole("option", { name: "毛笔", exact: true }).tap();
  await page.mouse.move(220, 280);
  await page.mouse.down();
  await page.mouse.move(500, 330, { steps: 15 });
  await page.mouse.up();
  await page.getByRole("button", { name: "保存到本机", exact: true }).tap();
  await expect(page.getByText("已保存到本机", { exact: true })).toBeVisible();
  await page.reload();
  await page.locator(".qk-board").waitFor();
  expect(await page.evaluate(() => window.whiteboardDemo.captureDraft().elements[0].customData.quirekitBrush)).toBe("inkWash");
  await page.getByRole("button", { name: "分享", exact: true }).tap();
  await page.getByRole("button", { name: "创建分享链接" }).tap();
  await expect(page.getByRole("alert")).toHaveText("无法连接协作服务");
  await page.keyboard.press("Escape");
  await page.context().setOffline(false);
  await page.getByRole("button", { name: "分享", exact: true }).tap();
  await page.getByRole("button", { name: "创建分享链接" }).tap();
  const link = page.getByLabel("仅查看链接", { exact: true });
  await expect(link).toBeVisible();
  const guest = await browser.newPage();
  await guest.goto(await link.inputValue());
  await expect(guest.locator(".qk-board[data-readonly]")).toBeVisible();
  const download = guest.waitForEvent("download");
  await guest.getByRole("button", { name: "下载源文件" }).click();
  const { readFile } = await import("node:fs/promises");
  const saved = JSON.parse(await readFile(await (await download).path(), "utf-8"));
  expect(saved.elements[0].customData.quirekitBrush).toBe("inkWash");
  await guest.close();
  expect(errors).toEqual([]);
  console.log("Offline reload, draw, local persistence, relay failure and reconnect passed.");
  await checkAssistantRecovery(browser, address);
} finally {
  server.kill();
  await browser.close();
}
