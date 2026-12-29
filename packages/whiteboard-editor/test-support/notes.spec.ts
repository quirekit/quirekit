import { expect, test, type Page } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const packages = fileURLToPath(new URL("../../", import.meta.url));
const hasNotes = readdirSync(packages).filter(name => name.startsWith("whiteboard-"))
  .map(name => packages + name + "/src/standalone.ts")
  .some(path => existsSync(path) && readFileSync(path, "utf8").includes("standaloneNotes"));
test.skip(!hasNotes, "Optional note extension not installed");

const answer = {
  title: "周末野餐",
  blocks: [
    { kind: "paragraph", text: "周六两点在河滨公园东门集合。", sources: [1, 2] },
    { kind: "task", text: "带野餐垫", sources: [3] },
    { kind: "uncertain", text: "饮料种类", sources: [4] }
  ]
};

/** @param page - Isolated standalone app. @param select - Explicitly omit the overlapping private ink and text. */
async function meeting(page: Page, select = true) {
  await page.goto("/");
  await page.waitForFunction(() => !!window.whiteboardDemo);
  await page.evaluate(
    async ({ packages, select }) => {
      const path = "/@fs" + packages + "whiteboard/src/index.ts";
      const { createWhiteboardElement, createWhiteboardDocument } = await import(/* @vite-ignore */ path);
      const board = window.whiteboardDemo!;
      const elements = [
        {
          ...createWhiteboardElement("hidden", "rectangle"),
          x: 0,
          y: 0,
          width: 300,
          height: 180,
          backgroundColor: "#ff0000"
        },
        ...["周六两点", "河滨公园东门", "带野餐垫"].map((text, i) => ({
          ...createWhiteboardElement("fact" + i, "text"),
          groupIds: ["meeting"],
          width: 200,
          height: 30,
          x: 10,
          y: 15 + i * 42,
          text,
          originalText: text
        })),
        {
          ...createWhiteboardElement("ink", "freedraw"),
          x: 10,
          y: 150,
          width: 40,
          height: 15,
          points: [
            [0, 0],
            [40, 15]
          ],
          strokeColor: "#0000ff",
          strokeWidth: 5
        },
        {
          ...createWhiteboardElement("personal", "text"),
          x: 0,
          y: 200,
          width: 220,
          height: 35,
          text: "私人便签",
          originalText: "私人便签"
        }
      ];
      await board.importScene(JSON.stringify({ ...createWhiteboardDocument("meeting").scene, elements }));
      if (select) board.commands.selectObjects(["fact0", "fact1", "fact2", "ink"]);
    },
    { packages, select }
  );
}

/** @param page - Isolated browser. @returns Requests captured from the production provider adapter. */
async function mockVision(page: Page) {
  await page.addInitScript(() => {
    const p = {
      id: "fixture",
      model: "fixture-vision",
      providerLabel: "Fixture",
      baseUrl: "https://fixture.invalid/v1",
      protocol: "openai-completions",
      authScheme: "bearer",
      maxOutputTokens: 8192,
      contextWindowTokens: 64000,
      contextBudgetPercent: 70,
      thinkingLevel: "off",
      vision: true
    };
    localStorage.setItem(
      "quirekit.ai.pi-provider-settings.v4",
      JSON.stringify({ version: 4, mode: "browser", profiles: [p], defaultProfileId: p.id, hostUrl: "" })
    );
    localStorage.setItem(
      "quirekit.ai.pi-provider-api-keys.local.v4",
      JSON.stringify({ version: 1, values: { fixture: "test-only" } })
    );
  });
  const requests: string[] = [];
  await page.route("https://fixture.invalid/**", async (route) => {
    requests.push(route.request().postData()!);
    const chunks = [{ role: "assistant", content: JSON.stringify(answer) }, {}].map(
      (delta, i) =>
        "data: " +
        JSON.stringify({
          id: "fixture",
          object: "chat.completion.chunk",
          created: 1,
          model: "fixture-vision",
          choices: [{ index: 0, delta, finish_reason: i ? "stop" : null }]
        }) +
        "\n\n"
    );
    await route.fulfill({ contentType: "text/event-stream", body: chunks.join("") + "data: [DONE]\n\n" });
  });
  return requests;
}

test("only the selected pixels and facts reach the model, real blocks persist and locate their originals", async ({
  page
}) => {
  const requests = await mockVision(page);
  await meeting(page);
  const scene = () => page.evaluate(() => window.whiteboardDemo!.getScene());
  const before = await scene();
  const start = page.getByRole("button", { name: "AI 整理成笔记", exact: true });
  const pane = page.locator(".qk-board-extension");
  await start.click();
  const title = pane.locator("h1");
  await expect(title).toHaveText("周末野餐");
  await expect(pane).toContainText("待核对 · 饮料种类");
  expect(requests).toHaveLength(1);
  expect(requests[0]).toContain("河滨公园东门");
  expect(requests[0]).not.toMatch(/私人便签|fact0|personal|#ff0000/);
  const pixels = await page.evaluate(
    async (url) => {
      const img = new Image();
      img.src = url;
      await img.decode();
      const c = document.createElement("canvas");
      c.width = img.width;
      c.height = img.height;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      const rgba = ctx.getImageData(0, 0, c.width, c.height).data;
      let red = 0,
        blue = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        if (rgba[i]! > 210 && rgba[i + 2]! < 45) red++;
        if (rgba[i + 2]! > 210 && rgba[i]! < 45) blue++;
      }
      return { red, blue };
    },
    requests[0]!.match(/data:image\/png;base64,[a-z0-9+/=]+/iu)![0]
  );
  expect(pixels.red).toBe(0);
  expect(pixels.blue).toBeGreaterThan(50);
  await title.click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("纪要");
  await pane.locator('[data-block-list-marker="task"]').click();
  await expect(pane.getByRole("checkbox")).toBeChecked();
  const pending = page.waitForEvent("download");
  await pane.getByRole("button", { name: "导出笔记" }).click();
  const raw = await readFile((await (await pending).path())!, "utf8");
  expect(JSON.parse(raw)).toMatchObject({
    type: "doc",
    content: [{ type: "heading" }, { type: "paragraph" }, { type: "paragraph" }, { type: "paragraph" }]
  });
  expect(raw).not.toMatch(/私人便签|fact0|personal/);
  await pane.getByRole("button", { name: "关闭" }).click();
  await start.click();
  await expect(title).toHaveText("周末野餐纪要");
  await expect(pane.getByRole("checkbox")).toBeChecked();
  await pane.locator("p").first().click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  await expect(pane).toBeHidden();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["fact0", "fact1"]);
  expect(await scene()).toEqual(before);
  await page.evaluate(() => {
    const commands = window.whiteboardDemo!.commands;
    commands.moveSelection({ dx: 10, dy: 0 });
    commands.openPanel("pageNotes");
  });
  await pane.getByRole("button", { name: "周末野餐纪要" }).click();
  await pane.locator("p").first().click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  await expect(pane).toContainText("原迹已修改");
  expect(requests).toHaveLength(1);
});

test("cancel, fail, retry on the page, and reopen while offline without a second note", async ({ page }) => {
  const requests = await mockVision(page);
  await meeting(page, false);
  const start = page.getByRole("button", { name: "AI 整理成笔记" });
  const pane = page.locator(".qk-board-extension");
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "https://fixture.invalid/**",
    async (route) => {
      await blocked;
      await route.abort().catch(() => {});
    },
    { times: 1 }
  );
  const sent = page.waitForRequest("https://fixture.invalid/**");
  await start.click();
  await sent;
  await pane.getByRole("button", { name: "取消" }).click();
  release();
  await expect(pane).toBeHidden();
  await page.route("https://fixture.invalid/**", (route) => route.fulfill({ status: 400, body: "invalid input" }), {
    times: 1
  });
  await start.click();
  await expect(pane.getByRole("alert")).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith("quirekit.notes.")))).toBe(
    false
  );
  await pane.getByRole("button", { name: "重试" }).click();
  await expect(pane.locator("h1")).toHaveText("周末野餐");
  expect(requests[0]).toContain("私人便签");
  await pane.getByRole("button", { name: "关闭" }).click();
  await page.context().setOffline(true);
  await start.click();
  await expect(pane.locator("h1")).toHaveText("周末野餐");
  expect(requests).toHaveLength(1);
  expect(
    await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("quirekit.notes.")))
  ).toHaveLength(1);
});

test("an empty scope stays local and unconfigured vision offers explicit native extraction", async ({ page }) => {
  await page.goto("/");
  const start = page.getByRole("button", { name: "AI 整理成笔记" });
  const pane = page.locator(".qk-board-extension");
  await start.click();
  await expect(pane).toContainText("先写下内容再整理");
  await meeting(page);
  await start.click();
  await pane.getByRole("button", { name: "提取文字" }).click();
  await expect(pane.locator("h1")).toHaveText("周六两点");
  await expect(pane).toContainText("带野餐垫");
  await expect(pane).not.toContainText("私人便签");
});

test("a late page reply cannot enter the note library after selecting a smaller region", async ({ page }) => {
  await mockVision(page);
  await meeting(page, false);
  let release!: () => void;
  const blocked = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("https://fixture.invalid/**", async (route) => {
    await blocked;
    await route.fallback();
  });
  const sent = page.waitForRequest("https://fixture.invalid/**");
  await page.getByRole("button", { name: "AI 整理成笔记" }).click();
  await sent;
  await page.evaluate(() => {
    window.whiteboardDemo!.commands.selectObjects(["fact0"]);
  });
  release();
  const pane = page.locator(".qk-board-extension");
  await expect(pane).not.toContainText("正在整理本页");
  await expect(pane.locator("h1")).toHaveCount(0);
  expect(await page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith("quirekit.notes.")))).toBe(
    false
  );
});
