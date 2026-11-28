import { afterEach, describe, expect, it, vi } from "vitest";
import { unzipSync } from "fflate";
import { OFDDocument } from "../../index";
import { openOFDSource } from "../source";
import * as parsing from "../xml/parse";
import { readSourceBase } from "../model/read";
import { applySourceStructure } from "../structure/revision";
import type { OFDStructureChange } from "../structure/types";

/** Builds five pages of four editable text drawings each. @returns Complete original bytes. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  for (let index = 0; index < 5; index++) {
    const page = document.addPage({ width: 210, height: 297 });
    for (let line = 0; line < 4; line++) page.drawText(`P${index}L${line}`, { font, size: 4,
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
 * Draws moves of random drawings to random other pages, sometimes anchored after a drawing of the target page, naming a
 * drawing an earlier move took, or moving onto a page an earlier move also filled, so runs break and some are refused.
 * @param source - Opened fixture. @param random - Random numbers. @returns Structural operations.
 */
function sequence(source: ReturnType<typeof openOFDSource>, random: () => number): OFDStructureChange[] {
  const objects = source.objects.filter(object => object.text), pages = source.pages.map(page => page.path);
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  const changes: OFDStructureChange[] = [];
  for (let step = 0, count = 2 + Math.floor(random() * 6); step < count; step++) {
    const from = pick(pages), target = pick(pages.filter(page => page !== from));
    const keys = objects.filter(object => object.pagePath === from && random() < 0.5).map(object => object.key);
    if (!keys.length) continue;
    const anchor = random() < 0.3 ? objects.find(object => object.pagePath === target)?.key : undefined;
    changes.push({ type: "move-objects", keys, targetPagePath: target, ...anchor ? { afterKey: anchor } : {} });
  }
  return changes;
}

afterEach(() => vi.restoreAllMocks());

describe("consecutive moves written together", () => {
  it.each(Array.from({ length: 300 }, (_, index) => index + 1))("writes the same bytes as moving one by one, and refuses the same moves (seed %i)", async seed => {
    const original = await fixture(), source = openOFDSource(original), changes = sequence(source, seeded(seed));
    /** @param runs - Whether runs are written together. @returns Written entries, or the refusal message. */
    const apply = (runs: boolean) => {
      const base = readSourceBase(original, new Map(Object.entries(unzipSync(original))));
      try { const { base: result, objects } = applySourceStructure(base, changes, runs); return { entries: [...result.entries].map(([path, bytes]) => [path, Buffer.from(bytes).toString("base64")]), objects }; }
      catch (error) { return { refused: error instanceof Error ? error.message : String(error) }; }
    };
    expect(apply(true)).toEqual(apply(false));
  });

  it("reads each page once when every page passes drawings on to the next", async () => {
    const original = await fixture(), source = openOFDSource(original), pages = source.pages.map(page => page.path);
    const changes = pages.slice(0, -1).map((path, index) => ({ type: "move-objects" as const,
      keys: source.objects.filter(object => object.pagePath === path).slice(-1).map(object => object.key), targetPagePath: pages[index + 1]! }));
    const parse = vi.spyOn(parsing, "parseSourceXml");
    const edited = source.apply(changes);
    for (const path of pages) expect(parse.mock.calls.filter(([, read]) => read === path)).toHaveLength(1);
    expect(edited.objects.filter(object => object.pagePath === pages.at(-1)).map(object => object.text!.codes[0]!.text)).toEqual(["P4L0", "P4L1", "P4L2", "P4L3", "P3L3"]);
  });
});
