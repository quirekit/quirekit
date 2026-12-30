import { expect, test, type Page } from "@playwright/test";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { readFile, writeFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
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

/** @param page - Isolated browser. @param correction - Suggested new text after one invalid excerpt reply.
 * @returns Requests captured from the production provider adapter. */
async function mockVision(page: Page, correction?: string) {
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
    const reply = !correction || requests.length === 1 ? answer : {
      title: "不应改标题", blocks: [{ kind: "paragraph", text: correction, sources: [requests.length === 2 ? 2 : 1] }]
    };
    const chunks = [{ role: "assistant", content: JSON.stringify(reply) }, {}].map(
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
  await expect(page.locator(".qk-board-style")).toBeHidden();
  await expect(page.locator(".qk-board-handles")).toBeHidden();
  const point = await page.evaluate(() => {
    const { point, k } = window.whiteboardDemo!.getViewport!()!;
    const box = document.querySelector(".qk-board-canvas")!.getBoundingClientRect();
    return { x: box.x + box.width / 2 + (30 - point.x) * k, y: box.y + box.height / 2 + (157.5 - point.y) * k };
  });
  await page.mouse.click(point.x, point.y);
  await page.keyboard.insertText("带橙汁");
  await expect(pane.locator("p").last()).toHaveText("带橙汁");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(pane.locator("p").last()).toHaveText("待核对 · 饮料种类");
  expect(await scene()).toEqual(before);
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
  await pane.getByRole("button", { name: "块文档 JSON" }).click();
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
  await expect(page.locator(".qk-board-handles")).toBeVisible();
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
  const moved = await scene();
  const count = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("quirekit.notes.")).length);
  const copy = pane.getByRole("button", { name: "关联并保存副本" });
  await expect(pane).toContainText("另有 1 处引用无法沿用");
  await pane.getByRole("button", { name: "取消" }).click();
  expect(await count()).toBe(1);
  await pane.getByRole("button", { name: "定位原迹" }).click();
  if (process.env.QK_LINK_EVIDENCE) await page.screenshot({ path: process.env.QK_LINK_EVIDENCE + "/web-link.png" });
  await copy.click();
  await expect(pane).toContainText("关联副本已存本机");
  expect(await count()).toBe(2);
  await expect(pane.getByRole("checkbox")).toBeChecked();
  await pane.getByRole("button", { name: "导出笔记" }).click();
  const download = page.waitForEvent("download");
  await pane.getByRole("button", { name: "可编辑笔记（含原迹关联）", exact: true }).click();
  const file = await download;
  if (process.env.QK_LINK_EVIDENCE) {
    await file.saveAs(process.env.QK_LINK_EVIDENCE + "/web-link.qnote");
    await writeFile(process.env.QK_LINK_EVIDENCE + "/web-link.qboard", JSON.stringify(moved));
  }
  const linked = JSON.parse(await readFile((await file.path())!, "utf8")).note;
  const [heading, first, task, ink] = linked.content.content.map((block: { attrs: { blockId: string } }) => block.attrs.blockId);
  expect(linked.links[heading]).toBeUndefined();
  expect(linked.links[first]).toEqual([1,2]);
  expect(linked.links[task]).toEqual([3]);
  expect(linked.links[ink]).toEqual([4]);
  expect(linked.source.items.map((item: { id: string }) => item.id)).toEqual(["fact0", "fact1", "fact2", "ink"]);
  await pane.locator("p").first().click();
  await pane.getByRole("button", { name: "定位原迹" }).click();
  await expect(pane).toBeHidden();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["fact0","fact1"]);
  expect(await scene()).toEqual(moved);
  expect(requests).toHaveLength(1);
});

test("save an offline agenda and open tasks without replacing the corrected original", async ({page}) => {
  const requests = await mockVision(page);
  await meeting(page);
  const start=page.getByRole("button",{name:"AI 整理成笔记",exact:true});
  const pane=page.locator(".qk-board-extension");
  const button=(name:string)=>pane.getByRole("button",{name,exact:true});
  const task=pane.locator(".qk-html-editor p").filter({hasText:"野餐垫"});
  await start.click();
  await task.click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("（加厚）");
  await page.context().setOffline(true);
  const output=process.env.QK_MODE_OUTPUT;
  const exportCopy=async (name:string)=>{
    await button("导出笔记").click();
    const pending=page.waitForEvent("download");
    await button("可编辑笔记（含原迹关联）").click();
    const file=await pending;
    if(output) await file.saveAs(output+"/"+name+".qnote");
    return JSON.parse(await readFile((await file.path())!,"utf8")).note;
  };
  const original=await exportCopy("edited-web");
  await button("整理方式").click();
  await button("会议纪要").click();
  await expect(pane).toContainText("带野餐垫（加厚）");
  await button("取消").click();
  await expect(pane.locator("h1")).toHaveText("周末野餐");
  await button("整理方式").click();
  await button("待办清单").click();
  await button("保存副本").click();
  await expect(pane.locator("h1")).toHaveText("待办清单");
  const list=await exportCopy("tasks-web");
  expect(list.variant).toBe("tasks");
  expect(list.edited).toEqual(original.edited);
  expect(list.source.items.map((v:{id:string})=>v.id)).toEqual(["fact2"]);
  expect(JSON.stringify(list)).not.toContain("河滨公园");
  await button("关闭").click();
  await start.click();
  await expect(pane.locator("h1")).toHaveText("周末野餐");
  await pane.locator('[data-block-list-marker="task"]').click();
  await button("整理方式").click();
  await button("待办清单").click();
  await expect(pane).toContainText("没有未完成的待办");
  await button("返回").click();
  await button("整理方式").click();
  await button("会议纪要").click();
  await button("保存副本").click();
  await expect(pane.locator("h1")).toHaveText("会议纪要 · 周末野餐");
  await expect(pane.getByRole("checkbox")).toBeChecked();
  await expect(task).toContainText("带野餐垫（加厚）");
  if(output) await page.screenshot({path:output+"/minutes-web.png"});
  const minutes=await exportCopy("minutes-web");
  expect(minutes.variant).toBe("minutes");
  expect(minutes.revision).toBeGreaterThan(list.revision);
  expect(requests).toHaveLength(1);
});

test("review one edited paragraph, retry, decline, accept and undo without sending adjacent sources", async ({ page }) => {
  const requests = await mockVision(page, "带一张野餐垫 <b>大号</b>");
  await meeting(page);
  await page.getByRole("button", { name: "AI 整理成笔记" }).click();
  const pane = page.locator(".qk-board-extension");
  const button = (name: string) => pane.getByRole("button", { name, exact: true });
  const task = pane.locator(".qk-html-editor p").filter({ hasText: "野餐垫" });
  const again = button("重新识别本段");
  await pane.locator("h1").click();
  await again.click();
  await expect(pane.getByRole("alert")).toContainText("正文");
  await pane.locator('[data-block-list-marker="task"]').click();
  await task.click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("，手改备注");
  await expect(task).toContainText("带野餐垫，手改备注");
  let release!: () => void;
  const blocked = new Promise<void>(resolve => { release = resolve; });
  await page.route("https://fixture.invalid/**", async route => {
    await blocked;
    await route.abort().catch(() => {});
  }, { times: 1 });
  const sent = page.waitForRequest("https://fixture.invalid/**");
  await again.click();
  expect((await sent).postData()).not.toMatch(/周六|手改备注|私人便签|公园/);
  await button("取消").click();
  release();
  await expect(task).toContainText("带野餐垫，手改备注");
  await again.click();
  await button("重试").click();
  await expect(pane.locator(".qk-notes-review")).toContainText("手动校正");
  await expect(pane.locator(".qk-notes-review p")).toHaveText(["带野餐垫，手改备注", "带一张野餐垫 <b>大号</b>"]);
  if (process.env.QK_REVIEW_SHOT) await page.screenshot({ path: process.env.QK_REVIEW_SHOT });
  await button("保留原文").click();
  await expect(task).toContainText("带野餐垫，手改备注");
  await again.click();
  await button("使用识别结果").click();
  await expect(task).toContainText("带一张野餐垫 <b>大号</b>");
  await expect(task.locator("b")).toHaveCount(0);
  await expect(pane.getByRole("checkbox")).toBeChecked();
  await expect(pane.locator("h1")).toHaveText("周末野餐");
  await page.keyboard.press("ControlOrMeta+z");
  await expect(task).toContainText("带野餐垫，手改备注");
  await page.keyboard.press("ControlOrMeta+Shift+z");
  await expect(task).toContainText("带一张野餐垫 <b>大号</b>");
  expect(requests).toHaveLength(4);
  for (const request of requests.slice(1)) {
    expect(request).toContain("带野餐垫");
    expect(request).not.toMatch(/周六|手改备注|私人便签|公园/);
  }
  await button("关闭").click();
  await page.getByRole("button", { name: "AI 整理成笔记" }).click();
  await expect(task).toContainText("带一张野餐垫 <b>大号</b>");
  expect(requests).toHaveLength(4);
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

test("export editable and readable notes, preview, cancel and import separate copies offline", async ({ page }) => {
  const requests = await mockVision(page);
  await meeting(page);
  const pane = page.locator(".qk-board-extension");
  const press = (name: string) => pane.getByRole("button", { name, exact: true }).click({ timeout: 5000 });
  const exportAs = async (format: string) => {
    await press("导出笔记");
    const pending = page.waitForEvent("download");
    await press(format);
    const file = await pending;
    if (process.env.QK_NOTE_EVIDENCE) await file.saveAs(process.env.QK_NOTE_EVIDENCE + "/" + file.suggestedFilename());
    return readFile((await file.path())!, "utf8");
  };
  const enter = async (value: string) => {
    await press("本页笔记");
    await pick(value);
  };
  const pick = async (value: string) => {
    const pending = page.waitForEvent("filechooser");
    await press("导入笔记");
    await (await pending).setFiles({ name: "note.qnote", mimeType: "application/json", buffer: Buffer.from(value) });
  };
  const count = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("quirekit.notes.")).length);
  await page.getByRole("button", { name: "AI 整理成笔记" }).click();
  await pane.locator("h1").click();
  await page.keyboard.press("End");
  await page.keyboard.insertText("纪要");
  await pane.locator('[data-block-list-marker="task"]').click();
  await expect(pane.getByRole("checkbox")).toBeChecked();
  const markdown = await exportAs("Markdown");
  expect(markdown).toContain("# 周末野餐纪要");
  expect(markdown).toContain("- [x] 带野餐垫");
  expect(markdown).not.toMatch(/fact0|nonce|私人便签|personal|ink/);
  const label = "可编辑笔记（含原迹关联）";
  const raw = await exportAs(label);
  const { note } = JSON.parse(raw);
  expect(note.edited).toHaveLength(2);
  expect(note.revision).toBeGreaterThanOrEqual(2);
  expect(raw).not.toMatch(/私人便签|personal|base64|wordNumberingRegistry/);
  await page.context().setOffline(true);
  await enter(raw);
  await expect(pane).toContainText("原迹与本页匹配");
  if (process.env.QK_NOTE_EVIDENCE) await page.screenshot({ path: process.env.QK_NOTE_EVIDENCE + "/preview.png" });
  await press("取消");
  expect(await count()).toBe(1);
  await pick(raw.replace('"version":1', '"version":19'));
  await expect(pane.getByRole("alert")).toContainText("无法读取笔记");
  await press("取消");
  expect(await count()).toBe(1);

  // An explicit local companion binary can check both directions using the exact browser download.
  const binary = process.env.QK_NOTE_COMPANION;
  const native = (input: string, ...args: string[]) =>
    execFileSync(binary!, ["--note", ...args], { input, encoding: "utf8" });
  const edited = binary ? native(raw, "--set", "2", "周日出发 🏞️", "--toggle", "3") : raw;
  await pick(edited);
  await expect(pane).toContainText("原迹与本页匹配");
  await press("保存副本");
  await expect(pane.locator("h1")).toHaveText("周末野餐纪要");
  await expect(pane.getByRole("checkbox")).toBeChecked({ checked: !binary });
  await expect(pane.locator("p").first()).toHaveText(binary ? "周日出发 🏞️" : answer.blocks[0]!.text);
  expect(await count()).toBe(2);
  if (binary) {
    const created = native(JSON.stringify({ ...answer, title: "周日野餐", source: note.source }), "--from-plan");
    await enter(created);
    await expect(pane).toContainText("原迹与本页匹配");
    await press("保存副本");
    await expect(pane.locator("h1")).toHaveText("周日野餐");
    await pane.locator('[data-block-list-marker="task"]').click();
    await pane.locator("p").first().click();
    await page.keyboard.press("End");
    await page.keyboard.insertText("一起走");
    const second = await exportAs(label);
    expect(native(second, "--markdown")).toBe(await exportAs("Markdown"));
    const reopened = JSON.parse(native(second)).note;
    expect(reopened.content.content[1].content[0].text).toContain("一起走");
    expect(reopened.content.content[2].attrs.wordNumbering.task.checked).toBe(true);
    expect(reopened.links[reopened.content.content[1].attrs.blockId]).toEqual([1, 2]);
    expect(reopened.edited).toHaveLength(2);
    expect(reopened.source).toEqual(note.source);
  }
  expect(requests).toHaveLength(1);
  await pane.locator("p").first().click();
  await press("定位原迹");
  await expect(pane).toBeHidden();
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["fact0", "fact1"]);
});

test("place selected text from two blocks with distinct citations and undo both in one step", async ({ page }) => {
  await mockVision(page);
  await meeting(page);
  const pane = page.locator(".qk-board-extension");
  const scene = () => page.evaluate(() => window.whiteboardDemo!.getScene());
  const before = await scene();
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  await pane.locator("p").first().click();
  const [first, last] = await pane.evaluate(element => {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const coords: {x:number;y:number}[] = [];
    while (walker.nextNode()) {
      const node = walker.currentNode;
      const text = node.textContent ?? "";
      if (!text.includes("周六两点") && text !== "带野餐垫") continue;
      const range = document.createRange();
      range.setStart(node, text === "带野餐垫" ? text.length : 2);
      range.collapse(true);
      const box = range.getBoundingClientRect();
      coords.push({ x: box.x, y: box.y + box.height / 2 });
    }
    return coords;
  });
  await page.mouse.move(first!.x,first!.y);
  await page.mouse.down();
  await page.mouse.move(last!.x,last!.y,{ steps:12 });
  await page.mouse.up();
  await pane.getByRole("button", { name: "放回白板" }).click();
  await expect(pane).toBeHidden();
  const added = (await scene()).elements.slice(before.elements.length);
  expect(added.map(e => e.originalText)).toEqual(["两点在河滨公园东门集合。","带野餐垫"]);
  expect(added[0]).toMatchObject({customData:{quirekitSource:{items:[{id:"fact0"},{id:"fact1"}]}}});
  expect(added[1]).toMatchObject({customData:{quirekitSource:{items:[{id:"fact2"}]}}});
  expect(Number(added[1]!.y)).toBeGreaterThan(Number(added[0]!.y)+Number(added[0]!.height));
  expect(JSON.stringify(added)).not.toMatch(/私人便签|周六|饮料种类|周末野餐/u);
  await page.evaluate(() => window.whiteboardDemo!.commands.undo());
  expect(await scene()).toEqual(before);
});

test("put only the chosen passage back on the board and find its original objects after reopening", async ({ page }) => {
  const requests = await mockVision(page);
  await meeting(page);
  const pane = page.locator(".qk-board-extension");
  const scene = () => page.evaluate(() => window.whiteboardDemo!.getScene());
  const before = await scene();
  await page.getByRole("button", { name: "AI 整理成笔记", exact: true }).click();
  await pane.locator("p").first().click();
  await pane.getByRole("button", { name: "放回白板" }).click({ timeout: 5000 });
  await expect(pane).toBeHidden();
  const saved = await scene();
  expect(saved.elements.slice(0, -1)).toEqual(before.elements);
  const paragraph = saved.elements.at(-1)!;
  expect(paragraph.originalText).toBe(answer.blocks[0]!.text);
  expect(JSON.stringify(paragraph)).not.toMatch(/带野餐垫|饮料种类|私人便签|fact2/);
  await page.evaluate(async (json) => {
    await window.whiteboardDemo!.importScene(json);
  }, JSON.stringify(saved));
  await page.getByRole("button", { name: "搜索", exact: true }).click();
  await page.getByRole("searchbox").fill("周六两点在河滨公园");
  await page.getByRole("searchbox").press("Enter");
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual([paragraph.id]);
  await page.getByRole("button", { name: "命令菜单", exact: true }).click();
  const field = page.getByRole("combobox", { name: "命令菜单" });
  await field.fill("定位原迹");
  await field.press("Enter");
  expect(await page.evaluate(() => window.whiteboardDemo!.getSelectedIds!())).toEqual(["fact0", "fact1"]);
  expect(await scene()).toEqual(saved);
  expect(requests).toHaveLength(1);
});
