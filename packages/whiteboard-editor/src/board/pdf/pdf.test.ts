import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { readWhiteboardScene, whiteboardPages, whiteboardPdfRegion } from "@quirekit/whiteboard";
import { bookBytes } from "../pages/size";
import { PageBook } from "../pages/book";
import { validated } from "../model/scene";
import { importWhiteboardPdf, exportWhiteboardPdf } from "./file";
const bytes = readFileSync(new URL("./paper.pdf", import.meta.url));
it("keeps one original through pen edits, history and page changes", async () => {
  const scene = await importWhiteboardPdf(bytes);
  const pages = whiteboardPages(scene);
  const book = new PageBook(validated(scene));
  book.go(1);
  const item = {
    id: "line",
    type: "line",
    x: 40,
    y: 70,
    width: 90,
    height: 0,
    points: [
      [0, 0],
      [90, 0]
    ],
    angle: 0,
    version: 1,
    versionNonce: 12
  };
  book.edit(validated({ ...book.current.scene, elements: [item] }));
  book.history(false);
  expect(book.current.scene.elements).toHaveLength(0);
  book.history(true);
  const reopened = readWhiteboardScene(JSON.parse(JSON.stringify(book.source())));
  expect(reopened.quirekitPages!.pdf!.pages.map((p) => p.rotation)).toEqual([0, 90, 180, 270]);
  expect(whiteboardPages(reopened)[1]!.scene.elements[0]?.id).toBe("line");
  expect(whiteboardPdfRegion(reopened, pages[1]!.id, { x: 64, y: 49, width: 42, height: 42 })).toMatchObject({
    page: 2,
    x: 79,
    y: 84,
    width: 42,
    height: 42
  });
  expect(whiteboardPdfRegion(reopened, "unknown", { x: 0, y: 0, width: 1, height: 1 })).toBeUndefined();
  for (const [i, [x, y]] of [
    [49, 154],
    [64, 49],
    [269, 64],
    [154, 269]
  ].entries())
    expect(whiteboardPdfRegion(scene, pages[i]!.id, { x: x!, y: y!, width: 42, height: 42 })).toMatchObject({
      page: i + 1,
      x: 79,
      y: 84,
      width: 42,
      height: 42
    });
  const copy = await exportWhiteboardPdf(scene, async () => {
    throw Error("empty page should not paint");
  });
  expect((await PDFDocument.load(copy)).getPageCount()).toBe(4);
});
it("rejects damaged sources, page swaps and mismatched page geometry", async () => {
  await expect(importWhiteboardPdf(new Uint8Array(42))).rejects.toThrow();
  const scene = await importWhiteboardPdf(bytes);
  const book = scene.quirekitPages!;
  expect(() => readWhiteboardScene({ ...scene, quirekitPages: { ...book, rest: [...book.rest].reverse() } })).toThrow();
  const pdf = book.pdf!;
  const bad = {
    ...scene,
    quirekitPages: { ...book, pdf: { ...pdf, pages: pdf.pages.map((p, i) => (i === 1 ? { ...p, width: 666 } : p)) } }
  };
  await expect(exportWhiteboardPdf(bad, async () => new Uint8Array())).rejects.toThrow();
  const broken = { ...scene, quirekitPages: { ...book, pdf: { ...pdf, data: "AQID" } } };
  await expect(exportWhiteboardPdf(broken, async () => new Uint8Array())).rejects.toThrow();
});

it("retains a single untitled sheet and rejects changes to the underlying page order", async () => {
  const doc = await PDFDocument.create();
  doc.addPage([400, 300]);
  const book = new PageBook(validated(await importWhiteboardPdf(await doc.save())));
  const pageId = book.current.id;
  book.change("rename", "");
  const scene = book.source();
  expect(scene.quirekitPages?.first.id).toBe(pageId);
  expect(bookBytes(book.state)).toBe(new TextEncoder().encode(JSON.stringify(scene)).byteLength);
  book.change("duplicate");
  expect(book.source()).toEqual(scene);
  expect(() => book.append(validated(scene))).toThrow();
  for (let i = 0; i < 100; i++) doc.addPage([100, 100]);
  await expect(importWhiteboardPdf(await doc.save())).rejects.toThrow();
  await expect(importWhiteboardPdf(new Uint8Array(12 * 1024 * 1024 + 1))).rejects.toMatchObject({ code: "tooLarge" });
});
