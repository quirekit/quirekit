import { expect, it } from "vitest";
import { v4 as uuid } from "uuid";
import {
  WhiteboardLibrary,
  createWhiteboardDocument,
  readWhiteboardScene,
  migrateWhiteboardScene,
  type WhiteboardBookStore,
  type BookUpdate
} from "@quirekit/whiteboard";

/** @returns Instrumented atomic driver, with a single account scope. */
function drive() {
  const data = new Map<string, string>();
  const writes: BookUpdate[] = [];
  const reads: string[] = [];
  let full = false;
  const driver: WhiteboardBookStore = {
    allocate: uuid,
    async ids() {
      return [...data.keys()].filter((k) => !k.includes("/"));
    },
    async get(id, key) {
      const path = key ? id + "/" + key : id;
      reads.push(path);
      return data.get(path);
    },
    async commit({ id, expected, head, put, drop }) {
      if (full) throw new Error("QuotaExceeded");
      if (data.get(id) !== expected) return false;
      writes.push({ id, expected, head, put, drop });
      for (const [key, value] of put) data.set(id + "/" + key, value);
      for (const key of drop) data.delete(id + "/" + key);
      if (head === undefined) data.delete(id);
      else data.set(id, head);
      return true;
    }
  };
  return {
    data,
    writes,
    reads,
    driver,
    deny: () => {
      full = true;
    }
  };
}

const blank = createWhiteboardDocument("old").scene;
const image = { id: "asset", dataURL: "data:image/png;base64,iVBORw0KGgo=" };
const shape = { type: "text", id: "a", text: "One", x: 0, y: 0, width: 120, height: 25 };
const first = readWhiteboardScene({
  ...blank,
  files: { asset: image },
  elements: [shape, { ...shape, id: "b", type: "image", fileId: "asset" }]
});
const next = { ...first, elements: [{ ...shape, text: "Two" }, first.elements[1]!] };
const book = migrateWhiteboardScene(
  "Notes",
  readWhiteboardScene({
    ...first,
    quirekitPages: {
      version: 1,
      first: { id: "a", title: "First" },
      rest: [{ id: "b", title: "Second", scene: blank }]
    }
  })
);

it("commits a live single-page draft without scanning any other pages", async () => {
  const disk = drive();
  const lib = new WhiteboardLibrary(disk.driver);
  const initial = await lib.create(book);
  const draft = await lib.save(initial, { page: { id: "a", scene: next } }, true);
  await expect(lib.confirmPage(draft, "b")).rejects.toThrow();
  disk.reads.length = 0;
  const saved = await lib.confirmPage(draft, "a");
  expect(disk.reads.filter((k) => k.includes("/"))).toHaveLength(2);
  expect(disk.writes.at(-1)!.put.size).toBe(0);
  expect((await lib.page(saved, 0)).scene).toEqual(next);
  expect((await lib.page(saved, 0, "previous")).scene).toEqual(first);
});

it("loads only the requested page and recovers committed changes with no image or other page writes", async () => {
  const disk = drive();
  const lib = new WhiteboardLibrary(disk.driver);
  const original = await lib.create(book);
  expect(disk.writes[0]!.put.size).toBe(3);
  disk.reads.length = 0;
  const copy = await lib.open(original.id);
  expect(disk.reads).toEqual([original.id]);
  expect((await lib.page(copy, 1)).scene).toEqual(blank);
  expect(disk.reads.filter((k) => k.includes("/"))).toHaveLength(1);
  const draft = await lib.save(copy, { page: { id: "a", scene: next } }, true);
  expect(draft.draft).toBe(true);
  expect(disk.writes.at(-1)!.put.size).toBe(1);
  expect((await lib.page(draft, 0)).scene).toEqual(first);
  expect((await lib.page(draft, 0, "draft")).scene).toEqual(next);
  const reload = new WhiteboardLibrary(disk.driver);
  const saved = await reload.restore(await reload.open(original.id), "draft");
  expect(saved.draft).toBe(false);
  expect(disk.writes.at(-1)!.put.size).toBe(0);
  expect((await reload.page(saved, 0)).scene).toEqual(next);
  expect((await reload.page(saved, 0, "previous")).scene).toEqual(first);
  await expect(lib.save(copy, { title: "stale" })).rejects.toThrow("conflict");
  const renamed = await reload.save(saved, { title: "Next" });
  expect(disk.writes.at(-1)!.put.size).toBe(0);
  const separate = await reload.copy(renamed, "Next");
  expect(separate.id).not.toBe(saved.id);
  expect((await lib.list()).map((f) => f.title)).toEqual(["Next", "Next"]);
  const unchanged = [...disk.data];
  disk.deny();
  await expect(lib.save(renamed, { title: "fail" })).rejects.toThrow("QuotaExceeded");
  expect([...disk.data]).toEqual(unchanged);
});

it("reports missing assets, checks recovery before writing, refuses stale or revoked writes", async () => {
  const disk = drive();
  const alive = new AbortController();
  const lib = new WhiteboardLibrary(disk.driver, alive.signal);
  const original = await lib.create(book);
  const asset = [...disk.data.keys()].find((k) => disk.data.get(k)?.includes("base64"))!;
  const a = await lib.save(original, { page: { id: "a", scene: blank } });
  disk.data.delete(asset);
  await expect(lib.page(a, 0, "previous")).rejects.toThrow();
  await expect(lib.restore(a, "previous")).rejects.toThrow();
  expect((await lib.open(a.id)).revision).toBe(a.revision);
  alive.abort();
  await expect(lib.list()).rejects.toThrow();
  await expect(lib.save(a, { title: "No" })).rejects.toThrow();
  expect(disk.writes.length).toBe(2);
});
