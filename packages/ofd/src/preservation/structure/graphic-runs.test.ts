import { afterEach, describe, expect, it, vi } from "vitest";
import { unzipSync } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import * as parsing from "../xml/parse";
import { readSourceBase } from "../model/read";
import { applySourceStructure } from "./revision";
import type { OFDStructureChange } from "./types";

/** Builds five pages of four text drawings each, with a grid after the first two on every page. @returns Complete original bytes. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  for (let index = 0; index < 5; index++) {
    const page = document.addPage({ width: 210, height: 297 });
    for (let line = 0; line < 4; line++) page.drawText(`P${index}L${line}`, { font, size: 4,
      boundary: { x: 20, y: 30 + line * 30, width: 60, height: 8 }, codes: [{ text: `P${index}L${line}`, x: 0, y: 4, deltaX: [4, 4, 4] }] });
  }
  const source = openOFDSource(await document.save());
  let next = source.nextObjectId(source.pages[0]!.documentPath);
  const grids: OFDStructureChange[] = source.pages.flatMap(page => source.objects.filter(object => object.pagePath === page.path).slice(0, 2).map(anchor => ({
    type: "insert-grid" as const, anchorKey: anchor.key, id: String(next++), boundary: { x: 20, y: anchor.boundary.y + 10, width: 100, height: 12 }, rows: 2, columns: 2 })));
  return source.apply(grids).save();
}

/** @param seed - Sequence seed. @returns Deterministic random numbers in [0, 1). */
function seeded(seed: number): () => number {
  let state = seed * 2654435761 >>> 0;
  return () => { state = state * 1664525 + 1013904223 >>> 0; return state / 2 ** 32; };
}

/**
 * Draws grid insertions, grid updates and border and fill replacements on random pages: sometimes after the same anchor
 * twice, naming a grid an earlier operation replaced or inserted, or reusing an ID already taken, so runs break and some
 * operations are refused.
 * @param source - Opened fixture. @param random - Random numbers. @returns Structural operations.
 */
function sequence(source: ReturnType<typeof openOFDSource>, random: () => number): OFDStructureChange[] {
  const documentPath = source.pages[0]!.documentPath, texts = source.objects.filter(object => object.text), grids = source.objects.filter(object => object.kind === "PathObject");
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const changes: OFDStructureChange[] = [], inserted: string[] = [];
  let next = source.nextObjectId(documentPath);
  const id = () => String(random() < 0.08 ? next - 1 - Math.floor(random() * 3) : next++);
  for (let step = 0, count = 2 + Math.floor(random() * 10); step < count; step++) {
    const kind = random();
    if (kind < 0.3) {
      const anchor = pick(texts), grid = id();
      changes.push({ type: "insert-grid", anchorKey: anchor.key, id: grid, boundary: { x: 30, y: anchor.boundary.y + 12, width: 80, height: 10 }, rows: 1, columns: 2 });
      inserted.push(JSON.stringify([documentPath, anchor.pagePath, grid]));
    } else if (kind < 0.55) {
      const key = random() < 0.2 && inserted.length ? pick(inserted) : pick(grids).key, grid = grids.find(item => item.key === key);
      const box = grid?.boundary ?? { x: 30, y: 40, width: 80, height: 10 };
      changes.push({ type: "set-grid", key, boundary: box, rowHeights: [box.height / 2, box.height / 2], columnWidths: [box.width / 2, box.width / 2], stroke: false });
    } else {
      const anchor = random() < 0.5 ? pick(grids) : pick(texts), keys = random() < 0.2 ? grids.filter(item => item.pagePath === anchor.pagePath && item.key !== anchor.key).slice(0, 1).map(item => item.key) : [];
      const box = { x: anchor.boundary.x, y: anchor.boundary.y, width: 10, height: 5 };
      changes.push(kind < 0.8
        ? { type: "replace-strokes", anchorKey: anchor.key, keys, paths: [{ id: id(), boundary: box, color: "#336699", width: 0.3, dash: [], commands: [{ type: "move", x: 0, y: 0 }, { type: "line", x: 10, y: 0 }] }] }
        : { type: "replace-rectangles", anchorKey: anchor.key, keys, rectangles: [{ id: id(), boundary: box, color: "#FFEEDD" }] });
    }
  }
  return changes;
}

afterEach(() => vi.restoreAllMocks());

describe("consecutive grid and drawing operations written together", () => {
  it.each(Array.from({ length: 300 }, (_, index) => index + 1))("writes the same bytes as writing one by one, and refuses the same operations (seed %i)", async seed => {
    const original = await fixture(), source = openOFDSource(original), changes = sequence(source, seeded(seed));
    /** @param runs - Whether runs are written together. @returns Written entries, or the refusal message. */
    const apply = (runs: boolean) => {
      const base = readSourceBase(original, new Map(Object.entries(unzipSync(original))));
      try { const { base: result, objects } = applySourceStructure(base, changes, runs); return { entries: [...result.entries].map(([path, bytes]) => [path, Buffer.from(bytes).toString("base64")]), objects }; }
      catch (error) { return { refused: error instanceof Error ? error.message : String(error) }; }
    };
    expect(apply(true)).toEqual(apply(false));
  });

  it("reads each page once when every grid of a document is set, then given borders", async () => {
    const original = await fixture(), source = openOFDSource(original), grids = source.objects.filter(object => object.kind === "PathObject");
    let next = source.nextObjectId(source.pages[0]!.documentPath);
    const changes: OFDStructureChange[] = [
      ...grids.map(grid => ({ type: "set-grid" as const, key: grid.key, boundary: grid.boundary, rowHeights: [6, 6], columnWidths: [50, 50], stroke: false })),
      ...grids.map(grid => ({ type: "replace-strokes" as const, anchorKey: grid.key, keys: [], paths: [{ id: String(next++), boundary: grid.boundary, color: "#000000", width: 0.2, dash: [],
        commands: [{ type: "move" as const, x: 0, y: 0 }, { type: "line" as const, x: 100, y: 0 }] }] }))];
    const parse = vi.spyOn(parsing, "parseSourceXml");
    const edited = source.apply(changes);
    // The grids are set in one run and their borders in another, as each border is anchored to a grid the first run edited.
    for (const page of source.pages) expect(parse.mock.calls.filter(([, read]) => read === page.path)).toHaveLength(2);
    expect(edited.objects.filter(object => object.kind === "PathObject")).toHaveLength(2 * grids.length);
  });

  it("draws a grid placed before its anchor ahead of it, alone or in a run", async () => {
    const source = openOFDSource(await fixture()), page = source.pages[1]!;
    const first = source.objects.find(object => object.pagePath === page.path)!;
    let next = source.nextObjectId(page.documentPath);
    const grid = String(next++);
    const insert: OFDStructureChange = { type: "insert-grid", anchorKey: first.key, placement: "before", id: grid,
      boundary: { x: 20, y: 20, width: 80, height: 10 }, rows: 1, columns: 2 };
    const border: OFDStructureChange = { type: "insert-grid", anchorKey: first.key, id: String(next++),
      boundary: { x: 20, y: 60, width: 80, height: 10 }, rows: 1, columns: 1 };
    for (const changes of [[insert], [insert, border]]) {
      const order = source.apply(changes).objects.filter(object => object.pagePath === page.path).map(object => object.id);
      expect(order.slice(0, 2)).toEqual([grid, first.id]);
    }
    expect(() => source.apply([{ ...insert, placement: "inside" as "before" }])).toThrow("Invalid grid placement.");
  });
});
