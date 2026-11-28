import { afterEach, describe, expect, it, vi } from "vitest";
import { unzipSync } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import * as parsing from "../xml/parse";
import { readSourceBase } from "../model/read";
import { applySourceStructure } from "./revision";
import type { OFDReplaceTextObjectsChange, OFDStructureChange } from "./types";

/** Builds four pages of six editable text drawings each. @returns Complete original bytes. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  for (let index = 0; index < 4; index++) {
    const page = document.addPage({ width: 210, height: 297 });
    for (let line = 0; line < 6; line++) page.drawText(`P${index}L${line}`, { font, size: 4,
      boundary: { x: 20, y: 30 + line * 10, width: 60, height: 8 }, codes: [{ text: `P${index}L${line}`, x: 0, y: 4, deltaX: [4, 4, 4] }] });
  }
  return document.save();
}

/** @param seed - Sequence seed. @returns Deterministic random numbers in [0, 1). */
function seeded(seed: number): () => number {
  let state = seed * 2654435761 >>> 0;
  return () => { state = state * 1664525 + 1013904223 >>> 0; return state / 2 ** 32; };
}

/**
 * Draws a sequence of text replacements and insertions on random drawings, sometimes naming a drawing an earlier step
 * created or replaced, reusing or skipping IDs, or taking an ID already used, so runs break and some batches are refused.
 * @param source - Opened fixture. @param random - Random numbers. @returns Structural operations.
 */
function sequence(source: ReturnType<typeof openOFDSource>, random: () => number): OFDStructureChange[] {
  const keys = source.objects.filter(object => object.text).map(object => object.key), documentPath = source.pages[0]!.documentPath;
  const created: string[] = [], changes: OFDStructureChange[] = [];
  let next = source.nextObjectId(documentPath);
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  for (let step = 0, count = 2 + Math.floor(random() * 8); step < count; step++) {
    const anchor = created.length && random() < 0.2 ? pick(created) : pick(keys), [, page, own] = JSON.parse(anchor) as [string, string, string];
    const replace = random() < 0.6, id = random() < 0.1 ? String(next - 1) : String(next += 1 + Math.floor(random() * 2));
    const object = { id, templateKey: anchor, size: 4, boundary: { x: 20 + random() * 50, y: 30 + random() * 200, width: 60, height: 8 },
      codes: [{ text: `S${step}`, x: 0, y: 4, deltaX: [4] }] };
    const reused = replace && random() < 0.5 ? [{ ...object, id: own }] : [];
    const change: OFDReplaceTextObjectsChange = { type: "replace-text-objects", anchorKey: anchor, keys: replace ? [anchor] : [], objects: [...reused, object] };
    changes.push(change);
    created.push(JSON.stringify([documentPath, page, id]));
  }
  return changes;
}

afterEach(() => vi.restoreAllMocks());

describe("consecutive text replacements prepared together", () => {
  it.each(Array.from({ length: 300 }, (_, index) => index + 1))("writes the same bytes as applying one by one, and refuses the same batches (seed %i)", async seed => {
    const original = await fixture(), source = openOFDSource(original), changes = sequence(source, seeded(seed));
    /** @param runs - Whether runs are prepared together. @returns Written entries, or the refusal message. */
    const apply = (runs: boolean) => {
      const base = readSourceBase(original, new Map(Object.entries(unzipSync(original))));
      try { const { base: result, objects } = applySourceStructure(base, changes, runs); return { entries: [...result.entries].map(([path, bytes]) => [path, Buffer.from(bytes).toString("base64")]), objects }; }
      catch (error) { return { refused: error instanceof Error ? error.message : String(error) }; }
    };
    expect(apply(true)).toEqual(apply(false));
  });

  it("inserts after a drawing and replaces the drawing right after it in one run, as one by one", async () => {
    const original = await fixture(), source = openOFDSource(original), [first, second] = source.objects.filter(object => object.text);
    const next = String(source.nextObjectId(first!.documentPath));
    const changes: OFDStructureChange[] = [
      { type: "replace-text-objects", anchorKey: first!.key, keys: [], objects: [{ id: next, templateKey: first!.key, size: 4, boundary: first!.boundary, codes: [{ text: "插", x: 0, y: 4 }] }] },
      { type: "replace-text-objects", anchorKey: second!.key, keys: [second!.key], objects: [{ id: second!.id, templateKey: second!.key, size: 4, boundary: second!.boundary, codes: [{ text: "换", x: 0, y: 4 }] }] }];
    const run = (runs: boolean) => [...applySourceStructure(readSourceBase(original, new Map(Object.entries(unzipSync(original)))), changes, runs).base.entries.get(first!.pagePath)!];
    expect(run(true)).toEqual(run(false));
    const parse = vi.spyOn(parsing, "parseSourceXml");
    source.apply(changes);
    expect(parse.mock.calls.filter(([, path]) => path === first!.pagePath)).toHaveLength(1);
  });

  it("reads each page once for replacements on different pages", async () => {
    const original = await fixture(), source = openOFDSource(original), pages = source.pages.map(page => page.path);
    const changes = pages.map(path => source.objects.find(object => object.pagePath === path && object.text)!).map(object => ({ type: "replace-text-objects" as const,
      anchorKey: object.key, keys: [object.key], objects: [{ id: object.id, templateKey: object.key, size: 4, boundary: object.boundary, codes: [{ text: "新", x: 0, y: 4 }] }] }));
    const parse = vi.spyOn(parsing, "parseSourceXml");
    const edited = source.apply(changes);
    expect(parse.mock.calls.filter(([, path]) => pages.includes(path)).map(([, path]) => path)).toEqual(pages);
    expect(openOFDSource(edited.save()).objects.filter(object => object.text?.codes[0]?.text === "新")).toHaveLength(pages.length);
  });
});
