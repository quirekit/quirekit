import { expect, test } from "@playwright/test";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import type { BookPage, WhiteboardBookEntry } from "@quirekit/whiteboard";

const base = "/@fs" + fileURLToPath(new URL("../../", import.meta.url));
const folder = process.env.QK_BOOK_OUTPUT;

test("isolates workspaces and restores a draft across fresh IndexedDB connections", async ({ page }) => {
  await page.goto("/");
  const test = await page.evaluate(async (base) => {
    const { openWhiteboardLibrary }: typeof import("../src/books/browser") = await import(
      base + "whiteboard-editor/src/books/browser.ts"
    );
    const { createWhiteboardDocument, migrateWhiteboardScene }: typeof import("@quirekit/whiteboard") = await import(
      base + "whiteboard/src/index.ts"
    );
    const user = new AbortController();
    const one = await openWhiteboardLibrary("alice", user.signal);
    const initial = createWhiteboardDocument("scratch").scene;
    const entry = await one.library.create(migrateWhiteboardScene("同名", initial));
    const stale = await openWhiteboardLibrary("alice");
    const other = await openWhiteboardLibrary("bob");
    const a = await stale.library.open(entry.id);
    const before = await one.driver.get(entry.id);
    const single = JSON.parse(before!).current.pages[0].body.key;
    const orphan = one.driver.allocate();
    // A constraint failure on the second part must roll back the first part and the new directory together.
    const aborted = await one.driver
      .commit({
        id: entry.id,
        expected: before,
        head: "invalid",
        drop: [],
        put: new Map([
          [orphan, "incomplete"],
          [single, "duplicate"]
        ])
      })
      .then(
        () => false,
        () => true
      );
    if (!aborted || (await one.driver.get(entry.id, orphan)) !== undefined || (await one.driver.get(entry.id)) !== before)
      throw new Error("incomplete IndexedDB write escaped");
    const newPage = { ...initial, elements: [{ id: "one", type: "text", text: "草稿", x: 0, y: 0, width: 32, height: 20 }] };
    await one.library.save(entry, { page: { id: "cover", scene: newPage } }, true);
    const refusal = await stale.library.save(a, { title: "oops" }).catch((error) => String(error));
    const bob = await other.library.list();
    user.abort();
    const revoked = await one.library.list().then(
      () => false,
      () => true
    );
    stale.close();
    other.close();
    return { id: entry.id, revoked, bob, refusal };
  }, base);
  expect(test.refusal).toContain("conflict");
  expect(test.bob).toEqual([]);
  expect(test.revoked).toBe(true);
  await page.reload();
  const result = await page.evaluate(
    async ({ id, base }) => {
      const { openWhiteboardLibrary }: typeof import("../src/books/browser") = await import(
        base + "whiteboard-editor/src/books/browser.ts"
      );
      const db = await openWhiteboardLibrary("alice");
      const lib = db.library;
      const entry = await lib.open(id),
        before = await lib.page(entry, 0);
      const accepted = await lib.restore(entry, "draft");
      const saved = await lib.page(accepted, 0);
      const copy = await lib.copy(accepted, accepted.title);
      await lib.remove(accepted);
      const rows = await lib.list();
      db.close();
      return JSON.stringify({
        draft: entry.draft,
        before: before.scene.elements.length,
        text: saved.scene.elements[0]?.text,
        kept: rows.length === 1 && copy.id === rows[0]?.id && copy.id !== id
      });
    },
    { id: test.id, base }
  );
  expect(JSON.parse(result)).toEqual({ draft: true, before: 0, text: "草稿", kept: true });
});

test("write a 200 page drawing with 100000 strokes and 100 images without rewriting untouched pages", async ({ page }) => {
  test.setTimeout(150000);
  await page.goto("/");
  const metrics = await page.evaluate(async (base) => {
    const { openWhiteboardLibrary }: typeof import("../src/books/browser") = await import(
      base + "whiteboard-editor/src/books/browser.ts"
    );
    const { createWhiteboardDocument }: typeof import("@quirekit/whiteboard") = await import(base + "whiteboard/src/index.ts");
    const db = await openWhiteboardLibrary("stress");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 20;
    const ctx = canvas.getContext("2d")!;
    const source = createWhiteboardDocument("meeting").scene;
    const load = async (index: number): Promise<BookPage> => {
      const pen = Array.from({ length: 500 }, (_, i) => ({
        type: "freedraw",
        id: "ink-" + i,
        x: (i % 25) * 28,
        y: Math.floor(i / 25) * 27,
        width: 18,
        height: 17,
        version: 1,
        versionNonce: i + index,
        strokeColor: "#152340",
        strokeWidth: 2,
        points: Array.from({ length: 10 }, (_, j) => [2 * j, (i + j * 5 + index) % 18])
      }));
      const label = { id: "date", type: "text", text: "会议第" + (index + 1) + "页", x: 15, y: -52, width: 180, height: 28 };
      const image = { id: "stamp", type: "image", fileId: "file", x: 670, y: -48, width: 30, height: 30 };
      ctx.fillStyle = "rgb(" + (index + 1) + ",85,171)";
      ctx.fillRect(0, 0, 20, 20);
      const files = index % 2 ? {} : { file: { id: "file", dataURL: canvas.toDataURL("image/png") } };
      return {
        info: { id: "page-" + index, title: "第 " + (index + 1) + " 页" },
        scene: { ...source, elements: [label, ...pen, ...(index % 2 ? [] : [image])], files }
      };
    };
    const entry = await db.library.create({ title: "会议笔记", count: 200, load });
    const writes: string[][] = [];
    let headBytes = 0;
    const tracing = Object.assign({}, db.driver, {
      commit: async (update: import("@quirekit/whiteboard").BookUpdate) => {
        writes.push([...update.put.values()]);
        headBytes = new TextEncoder().encode(update.head).length;
        return db.driver.commit(update);
      }
    });
    const { WhiteboardLibrary }: typeof import("@quirekit/whiteboard") = await import(base + "whiteboard/src/index.ts");
    const lib = new WhiteboardLibrary(tracing);
    const doc = await lib.page(entry, 198);
    const copy = {
      ...doc.scene,
      elements: doc.scene.elements.map((e) => (e.id === "date" ? { ...e, text: "Web 已校对", version: 2 } : e))
    };
    const saved = await lib.save(entry, { page: { id: doc.info.id, scene: copy } });
    const result = await lib.page(saved, 198);
    const changed = saved.pages.filter((p, i) => p.stamp !== entry.pages[i]!.stamp).map((p) => p.id);
    db.close();
    return {
      id: entry.id,
      pages: entry.pages.length,
      writes: writes[0]!.length,
      bodyBytes: new TextEncoder().encode(writes[0]![0]!).length,
      headBytes,
      images: writes.flat().some((s) => s.includes("base64")),
      changed,
      label: result.scene.elements[0]!.text
    };
  }, base);
  expect(metrics).toMatchObject({ pages: 200, writes: 1, images: false, changed: ["page-198"], label: "Web 已校对" });
  await page.reload();
  const pending = page.waitForEvent("download");
  const check = await page.evaluate(
    async ({ base, id }) => {
      const { openWhiteboardLibrary }: typeof import("../src/books/browser") = await import(
        base + "whiteboard-editor/src/books/browser.ts"
      );
      const db = await openWhiteboardLibrary("stress");
      const doc: WhiteboardBookEntry = await db.library.open(id);
      let lines = 0,
        strokes = 0,
        points = 0,
        images = 0;
      const data = [];
      for await (const line of db.library.export(doc)) {
        if (lines++) {
          const page = JSON.parse(line) as BookPage;
          const pen = page.scene.elements.filter((e) => e.type === "freedraw");
          strokes += pen.length;
          for (const item of pen) points += (item.points as unknown[]).length;
          images += Object.keys(page.scene.files).length;
        }
        data.push(new Blob([line]));
      }
      const file = new Blob(data);
      const link = document.createElement("a");
      link.download = "meeting.qbook";
      link.href = URL.createObjectURL(file);
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      db.close();
      return { lines, strokes, points, images, size: file.size };
    },
    { base, id: metrics.id }
  );
  const file = await pending;
  if (folder) await file.saveAs(join(folder, "meeting.qbook"));
  expect(check).toMatchObject({ lines: 201, strokes: 100000, points: 1000000, images: 100 });
  console.log("Large whiteboard", JSON.stringify({ metrics, check }));
});

test("import the desktop revision, confirm both edits offline and save the last page", async ({ page }) => {
  const input = process.env.QK_BOOK_NATIVE;
  test.skip(!input, "Requires an exported desktop book");
  test.setTimeout(120000);
  await page.goto("/");
  await page.evaluate(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.id = "transfer-source";
    document.body.append(input);
  });
  await page.evaluate(async (base) => {
    await import(base + "whiteboard-editor/src/books/browser.ts");
  }, base);
  await page.context().setOffline(true);
  const file = page.locator("#transfer-source");
  await file.setInputFiles(join(input!, "native.qbook"));
  const pending = page.waitForEvent("download", { timeout: 120000 });
  const result = await file.evaluate(async (target, base) => {
    const { openWhiteboardLibrary }: typeof import("../src/books/browser") = await import(
      base + "whiteboard-editor/src/books/browser.ts"
    );
    const db = await openWhiteboardLibrary("return");
    const file = (target as HTMLInputElement).files![0]!;
    const doc = await db.library.create(file.stream() as unknown as AsyncIterable<Uint8Array>);
    const src = await db.library.source(doc);
    const first = await src.load(0),
      web = await src.load(198),
      last = await src.load(199);
    const scene = {
      ...last.scene,
      elements: last.scene.elements.map((e) => (e.id === "date" ? { ...e, text: "Web 再次校对", version: 2 } : e))
    };
    const saved = await db.library.save(doc, { page: { id: last.info.id, scene } });
    const pieces = [];
    for await (const part of db.library.export(saved)) pieces.push(new Blob([part]));
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob(pieces));
    link.download = "returned.qbook";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    db.close();
    return [first.scene.elements[0]!.text, web.scene.elements[0]!.text, src.count];
  }, base);
  expect(result).toEqual(["Rust 已校对", "Web 已校对", 200]);
  await (await pending).saveAs(join(input!, "returned.qbook"));
});

test("isolates private search, rejects late results and gives a copy no remote access", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(async (base) => {
    const { openWhiteboardLibrary }: typeof import("../src/books/browser") = await import(
      base + "whiteboard-editor/src/books/browser.ts"
    );
    const { createWhiteboardDocument, migrateWhiteboardScene }: typeof import("@quirekit/whiteboard") = await import(
      base + "whiteboard/src/index.ts"
    );
    const a = await openWhiteboardLibrary("reading"),
      b = await openWhiteboardLibrary("reading"),
      other = await openWhiteboardLibrary("other");
    const entry = await a.library.create(migrateWhiteboardScene("周会", createWhiteboardDocument("test").scene));
    const allow = await a.search.save(entry, { ...(await a.search.read(entry)), mode: "auto" });
    await b.search.verify(entry, allow);
    const pause = await b.search.save(entry, { ...allow, mode: "paused" });
    if (
      await a.search.save(entry, allow).then(
        () => true,
        () => false
      )
    )
      throw Error("pause lost");
    if (
      await other.search.read(entry).then(
        () => true,
        () => false
      )
    )
      throw Error("another account");
    const copy = await a.library.copy(entry, "周会");
    if ((await a.search.read(copy)).mode !== "local") throw Error("copied authorization");
    await a.search.clear(entry);
    if (
      await b.search.save(entry, pause).then(
        () => true,
        () => false
      )
    )
      throw Error("clear lost");
    const fresh = await a.search.read(entry);
    const renamed = await a.library.save(entry, { title: "周会2" });
    if (
      await a.search.save(entry, fresh).then(
        () => true,
        () => false
      )
    )
      throw Error("file changed");
    await a.library.remove(renamed);
    if ((await b.driver.get(entry.id, "private-search-v1")) !== undefined) throw Error("stale data after removal");
    a.close();
    b.close();
    other.close();
  }, base);
});
