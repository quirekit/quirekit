import { expect, test } from "@playwright/test";
import { exportWhiteboard } from "./helpers";

test("file actions check the original version but never put the authorized preview in the document", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  const picker = button("插入文件");
  await button("素材库").waitFor();
  await expect(picker).toHaveCount(0);
  await page.evaluate(() => window.whiteboardDemo!.setFileSource({}));
  await expect(picker).toHaveCount(0);
  await page.evaluate(() => {
    let count = 0,
      revision = "r1",
      conflict = true;
    const base = { namespace: "studio", fileId: "table:16", range: "预算!B2:C5", credentials: "hidden-token", url: "blob:never" };
    window.whiteboardDemo!.setFileSource({
      namespace: base.namespace,
      async pick() {
        return { kind: "reference", reference: ++count === 1 ? base : { ...base, version: "r3" } };
      },
      async resolve(ref) {
        return {
          status: "ready",
          title: "保密标题",
          summary: "内部测算 6827",
          revision: ref.version ?? revision,
          canOpen: true,
          canEdit: true
        };
      },
      async edit(ref, expected) {
        if (ref.range !== base.range || expected !== revision || "credentials" in ref) throw new Error("wrong locator");
        revision = conflict ? "r2" : "r3";
        if (conflict) {
          conflict = false;
          return "conflict";
        }
        document.body.dataset.original = revision;
        return "saved";
      },
      async open(ref, expected) {
        document.body.dataset.opened = [ref.range, expected].join(" ");
        return "denied";
      }
    });
  });
  await picker.click();
  const pane = page.locator(".qk-board-file-info");
  await expect(pane).toContainText("内部测算 6827");
  const saved = await page.evaluate(() => window.whiteboardDemo!.snapshot());
  const locator = { namespace: "studio", fileId: "table:16", range: "预算!B2:C5" };
  expect(saved.scene.elements[0]!.customData).toEqual({ quirekitKind: "file", reference: locator });
  expect(JSON.stringify(saved.scene)).not.toMatch(/保密标题|6827|hidden-token|blob:never|r1/);
  await button("编辑原件").click();
  await expect(page.locator(".qk-board-warning")).toContainText("原件已更新");
  await expect(pane).toContainText("r2");
  await button("编辑原件").click();
  await expect(pane).toContainText("r3");
  await button("打开原件").click();
  await expect(pane).toContainText("无权查看");
  await expect(pane).not.toContainText("保密标题");
  await expect(page.locator("body")).toHaveAttribute("data-opened", "预算!B2:C5 r3");
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshot())).toEqual(saved);
  await button("素材库").click();
  await page.getByText("我的素材 (0)").click();
  await expect(page.locator(".qk-board-gallery").getByRole("button",{name:"创建素材"})).toBeDisabled();
  await picker.click();
  await expect(pane).toContainText("固定版本 r3");
  await expect(button("编辑原件")).toHaveCount(0);
  const both = await exportWhiteboard(page);
  expect(both.elements).toHaveLength(2);
  expect(both.elements[1]).toMatchObject({ customData: { reference: { ...locator, version: "r3" } } });
  await button("撤销").click();
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshot())).toEqual(saved);
  await button("撤销").click();
  await expect(page.locator("body")).toHaveAttribute("data-original", "r3");
  expect(await page.evaluate(() => window.whiteboardDemo!.captureDraft()?.elements)).toEqual([]);
  await page.evaluate(async source => {
    const api = window.whiteboardDemo!;
    api.setFileSource(null);
    await api.importScene(source);
  }, JSON.stringify(saved.scene));
  await expect(picker).toHaveCount(0);
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshot())).toEqual(saved);
});

test("switching pages and revoking a host cancel pending picks and previews", async ({ page }) => {
  await page.goto("/");
  await page.locator(".qk-board-canvas").waitFor();
  const picker = page.getByRole("button", { name: "插入文件" });
  await page.evaluate(() => {
    let first = true;
    window.whiteboardDemo!.setFileSource({
      namespace: "studio",
      async pick(signal) {
        if (first) {
          first = false;
          await new Promise<void>(done =>
            signal.addEventListener("abort", () => {
              document.body.dataset.pick = "aborted";
              done();
            })
          );
        }
        return { kind: "reference", reference: { namespace: "studio", fileId: "x" } };
      },
      async resolve(_ref, signal) {
        await new Promise<void>(done =>
          signal.addEventListener("abort", () => {
            document.body.dataset.preview = "aborted";
            done();
          })
        );
        return { status: "ready", title: "late", revision: "r1" };
      }
    });
  });
  await picker.click();
  await page.getByRole("button", { name: "新增页面" }).click();
  await expect(page.locator("body")).toHaveAttribute("data-pick", "aborted");
  expect(await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements)).toEqual([]);
  await picker.click();
  await expect(page.locator(".qk-board-file-info")).toContainText("正在读取");
  await page.evaluate(() => window.whiteboardDemo!.setReadOnly(true));
  await expect(page.locator("body")).toHaveAttribute("data-preview", "aborted");
  await expect(picker).toHaveCount(0);
  await expect(page.locator(".qk-board-file-info")).toHaveCount(0);
  await page.evaluate(() => window.whiteboardDemo!.setFileSource(null));
  expect(await page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements)).toHaveLength(1);
});

test("current page and selection snapshots only contain the requested content and files", async ({ page }) => {
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("素材库").click();
  await button("插入便签").click();
  await button("新增页面").click();
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshotSelection().catch(error => error.code))).toBe("emptySelection");
  await page.evaluate(() =>
    window.whiteboardDemo!.setFileSource({
      async pick() {
        const canvas = document.createElement("canvas");
        const blob = await new Promise<Blob>(resolve => canvas.toBlob(value => resolve(value!)));
        return { kind: "snapshot", file: new File([blob], "approved.png", { type: "image/png" }) };
      }
    })
  );
  await button("插入文件").click();
  await expect.poll(() => page.evaluate(() => window.whiteboardDemo!.getPage().scene.elements.length)).toBe(1);
  const shot = await page.evaluate(() => window.whiteboardDemo!.snapshotSelection());
  expect(shot.scene.elements[0]!.type).toBe("image");
  expect(Object.keys(shot.scene.files)).toEqual([shot.scene.elements[0]!.fileId]);
  await button("素材库").click();
  await button("插入薄荷绿便签").click();
  const [all, active, selected] = await page.evaluate(async () => {
    const api = window.whiteboardDemo!;
    return Promise.all([api.snapshot(), api.snapshotPage(), api.snapshotSelection()]);
  });
  expect(all!.scene.quirekitPages!.rest).toHaveLength(1);
  expect(active!.scene.quirekitPages).toBeUndefined();
  expect(active!.scene.elements).toHaveLength(4);
  expect(active!.scene.files).toEqual(shot.scene.files);
  expect(selected!.scene.elements).toHaveLength(3);
  expect(selected!.scene.files).toEqual({});
  expect(JSON.stringify(selected!.scene)).not.toContain("想法");
  expect(JSON.stringify(selected!.scene)).toContain("别忘了");
  expect(selected!.preview.dataUrl).not.toEqual(all!.preview.dataUrl);
  await page.evaluate(source => window.whiteboardDemo!.importScene(source), JSON.stringify(selected!.scene));
  expect(await page.evaluate(() => window.whiteboardDemo!.snapshot())).toEqual(selected);
});

test("a denied lookup clears live pixels from other placements of the same original", async ({ page }) => {
  await page.goto("/");
  const canvas = page.locator(".qk-board-canvas");
  await canvas.waitFor();
  await page.evaluate(() => {
    let count = 0;
    window.whiteboardDemo!.setFileSource({
      namespace: "studio",
      async pick() {
        return { kind: "reference", reference: { namespace: "studio", fileId: "same", range: "A" + ++count } };
      },
      async resolve(ref) {
        return ref.range === "A1" ? { status: "ready", title: "First approved range", revision: "v1" } : { status: "denied" };
      }
    });
  });
  const place = async (x: number) => {
    await canvas.click({ position: { x, y: 270 }, button: "right" });
    await page.getByRole("menuitem", { name: "插入文件" }).click();
  };
  // Compare the first card's title region after the frame that consumes the change.
  const firstCard = () =>
    canvas.evaluate(async el => {
      await new Promise(requestAnimationFrame);
      const ctx = (el as HTMLCanvasElement).getContext("2d")!;
      const k = ctx.canvas.width / ctx.canvas.clientWidth;
      return ctx.getImageData(250 * k, 225 * k, 185 * k, 35 * k).data.reduce((sum, byte) => sum + byte, 0);
    });
  const info = page.locator(".qk-board-file-info");
  await place(330);
  await expect(info).toContainText("First approved range");
  await canvas.click({ position: { x: 160, y: 420 } });
  const authorized = await firstCard();
  await place(700);
  await expect(info).toContainText("无权查看");
  const revoked = await firstCard();
  await page.evaluate(() => window.whiteboardDemo!.setFileSource(null));
  const offline = await firstCard();
  expect(authorized).not.toBe(offline);
  expect(revoked).toBe(offline);
  const items = await page.evaluate(() => window.whiteboardDemo!.captureDraft()!.elements);
  expect(items.map(item => Number(item.x) + Number(item.width) / 2)).toEqual([330, 700]);
});
