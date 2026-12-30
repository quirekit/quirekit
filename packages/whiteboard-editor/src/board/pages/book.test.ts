import { describe, it, expect } from "vitest";
import { createWhiteboardDocument } from "@quirekit/whiteboard";
import { validated } from "../model/scene";
import { PageBook } from "./book";

describe("page history", () => {
  it("preserves legacy shape, returns to the edited page across navigation and saves the full draft", () => {
    const scene = validated(createWhiteboardDocument("demo").scene);
    const book = new PageBook(scene);
    book.change("remove");
    expect(book.source()).toBe(scene);
    book.change("add");
    const second = book.current.id;
    const edit = { ...book.current.scene, source: "drawing" };
    book.edit(edit);
    book.go(0);
    expect(book.past.length).toBe(2);
    book.history(false);
    expect(book.current.id).toBe(second);
    book.go(0);
    book.history(true);
    expect(book.current.scene).toBe(edit);
    expect(book.source({ ...edit, source: "typing" }).quirekitPages?.rest[0]?.scene.source).toBe("typing");
    book.change("rename", " Slide ");
    book.change("duplicate", "Slide copy");
    expect(book.current.id).not.toBe(second);
    expect(book.current.scene).not.toBe(edit);
    book.change("left");
    book.change("left");
    const restored = new PageBook(validated(JSON.parse(JSON.stringify(book.source()))));
    expect(restored.state.pages.map(p => p.title)).toEqual(["Slide copy", "", "Slide"]);
    expect(restored.current.scene).toEqual(edit);
    restored.change("remove");
    expect(restored.current.scene).toEqual(scene);
    restored.history(false);
    expect(restored.current.title).toBe("Slide copy");
  });
});

it("counts UTF-8 ink before committing, preserving an exportable page after overflow", async () => {
  const { bookBytes } = await import("./size");
  const book = new PageBook(validated(createWhiteboardDocument("size").scene));
  book.change("add", "第一章");
  const page = book.current.scene;
  const ink = { id: "one", type: "freedraw", x: 0, y: 0, width: 2, height: 1, points: [[0, 0], [2, 1]] };
  book.edit({ ...page, elements: [ink, { ...ink, id: "two" }] });
  const source = book.source();
  expect(bookBytes(book.state)).toBe(new TextEncoder().encode(JSON.stringify(source)).length);
  expect(() => book.edit({ ...page, elements: [{ ...ink, customData: { raw: "字".repeat(5600000) } }] })).toThrow(/16 MB/);
  expect(book.source()).toEqual(source);
  expect(validated(book.source())).toEqual(source);
});

describe("appending another board", () => {
  it("keeps the active page on undo and the same imported identities on redo", () => {
    const book = new PageBook(validated(createWhiteboardDocument("demo").scene));
    book.change("rename", "Review");
    book.change("add", "End");
    book.go(0);
    const source = book.source();
    book.append(validated(structuredClone(source)));
    const after = book.source();
    expect(book.state.active).toBe(2);
    expect(book.state.pages.map(p => p.title)).toEqual(["Review", "End", "Review", "End"]);
    expect(new Set(book.state.pages.map(p => p.id)).size).toBe(4);
    expect(validated(JSON.parse(JSON.stringify(after)))).toEqual(after);
    book.history(false);
    expect(book.source()).toEqual(source);
    expect(book.state.active).toBe(0);
    book.history(true);
    expect(book.state.active).toBe(2);
    expect(book.source()).toEqual(after);
  });

  it("rejects a batch when only its first page would fit without losing redo", () => {
    const book = new PageBook(validated(createWhiteboardDocument("demo").scene));
    book.change("add");
    const input = book.source();
    for (let n = 2; n < 100; ++n) book.change("add");
    book.history(false);
    const before = book.state;
    expect(() => book.append(input)).toThrow();
    expect(book.state).toBe(before);
    book.history(true);
    expect(book.state.pages).toHaveLength(100);
  });
});

it("keeps externally managed page identity and rejects changes to the unloaded book", () => {
  const scene = validated(createWhiteboardDocument("demo").scene);
  const book = new PageBook(scene, {id:"page-199", title:"December"});
  expect(book.current.id).toBe("page-199");
  expect(() => book.change("add")).toThrow();
  expect(() => book.append(scene)).toThrow();
  expect(() => book.replace(scene)).toThrow();
  book.edit({...scene, source:"reviewed"});
  expect(book.source().quirekitPages).toBeUndefined();
  expect(book.current.id).toBe("page-199");
  book.history(false);
  expect(book.current.scene).toBe(scene);
});
