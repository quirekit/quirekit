import { expect, it } from "vitest";
import { createWhiteboardDocument } from "../document";
import { readWhiteboardScene, whiteboardMaximumBytes } from "../validation";
import { decodeWhiteboardBook, encodeWhiteboardBook, migrateWhiteboardScene, legacyWhiteboardScene } from "./archive";

// The document package intentionally does not include DOM or Node declarations.
declare const TextEncoder: new () => { encode(raw: string): Uint8Array };
const page = createWhiteboardDocument("test").scene;
const original = readWhiteboardScene({
  ...page,
  trace: "extra data",
  quirekitPages: {
    version: 1,
    labels: { key: "value" },
    first: { id: "one", title: "首页", custom: "红" },
    rest: [{ id: "second", title: "周末", target: 42, scene: { ...page, caption: "🗓" } }]
  }
});

/** @param text - Transfer data. @returns Deliberately split UTF-8 input. */
function pieces(text: string) {
  const bytes = new TextEncoder().encode(text);
  return Array.from(bytes, (b) => Uint8Array.of(b));
}

it("streams two page records across UTF-8 boundaries and round trips unknown metadata", async () => {
  const pack = migrateWhiteboardScene("周会", original);
  const lines = [];
  for await (const data of encodeWhiteboardBook(pack)) lines.push(data);
  expect(lines).toHaveLength(3);
  const copy = await decodeWhiteboardBook(pieces(lines.join("")));
  expect(copy.title).toBe("周会");
  expect(legacyWhiteboardScene(copy)).toEqual(original);
  expect(legacyWhiteboardScene(migrateWhiteboardScene("单页", page))).toEqual(page);
  for (const raw of [
    lines[0]! + lines[1]!,
    lines.join("") + lines[2]!,
    lines[0]! + lines[1]! + lines[1]!,
    lines.join("").replace('"version":1', '"version":2')
  ]) {
    await expect(decodeWhiteboardBook(pieces(raw))).rejects.toThrow();
  }
  await expect(decodeWhiteboardBook([Uint8Array.of(255)])).rejects.toThrow();
});

it("keeps legacy page, item and UTF-8 limits even though independent pages can form a larger book", () => {
  const columns = Array.from({ length: 99 }, (_, i) => ({ id: "page" + i, title: "", scene: page }));
  const cover = { ...page, quirekitPages: { version: 1, first: { id: "0", title: "开始" }, rest: columns } };
  const book = migrateWhiteboardScene("100", readWhiteboardScene(cover));
  expect(legacyWhiteboardScene(book)).toEqual(cover);
  expect(() =>
    legacyWhiteboardScene({ ...book, pages: [...book.pages, { info: { id: "last", title: "" }, scene: page }] })
  ).toThrow();
  const item = {
    type: "freedraw",
    x: 2,
    y: 2,
    width: 1,
    height: 3,
    points: [
      [0, 0],
      [1, 3]
    ]
  };
  const elements = Array.from({ length: 10000 }, (_, i) => ({ ...item, id: "o" + i }));
  const full = { ...page, elements };
  expect(migrateWhiteboardScene("10000", full).pages).toHaveLength(1);
  expect(() => migrateWhiteboardScene("10001", { ...full, elements: [...elements, { ...item, id: "x" }] })).toThrow();
  const free = whiteboardMaximumBytes - new TextEncoder().encode(JSON.stringify({ ...page, padding: "手写" })).length;
  const exact = { ...page, padding: "手写" + "x".repeat(free) };
  expect(migrateWhiteboardScene("16 MiB", exact).pages).toHaveLength(1);
  expect(() => migrateWhiteboardScene("16 MiB + 1", readWhiteboardScene({ ...exact, padding: exact.padding + "x" }))).toThrow();
});
