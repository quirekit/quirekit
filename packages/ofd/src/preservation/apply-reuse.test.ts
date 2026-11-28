import { afterEach, describe, expect, it, vi } from "vitest";
import { OFDDocument } from "../index";
import { openOFDSource, setOFDSourceApplyReuse, type OFDSourceDocument } from "./source";
import * as revision from "./structure/revision";
import type { OFDSourceChange } from "./types";
import type { OFDReplaceTextObjectsChange } from "./structure/types";

/** Builds three pages of five editable text drawings each. @returns Complete original bytes. */
async function fixture(): Promise<Uint8Array> {
  const document = OFDDocument.create(), font = document.embedFont(undefined, { fontName: "Logical" });
  for (let index = 0; index < 3; index++) {
    const page = document.addPage({ width: 210, height: 297 });
    for (let line = 0; line < 5; line++) page.drawText(`P${index}L${line}`, { font, size: 4,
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
 * Draws a prefix of boundary assignments and text replacements, then a suffix of structure only: replacements, custom
 * data and removals, sometimes naming a drawing the prefix already moved or replaced, so some lists are refused.
 * @param source - Opened fixture. @param random - Random numbers. @returns Prefix and suffix.
 */
function lists(source: OFDSourceDocument, random: () => number): { prefix: OFDSourceChange[]; suffix: OFDSourceChange[] } {
  const keys = source.objects.filter(object => object.text).map(object => object.key), documentPath = source.pages[0]!.documentPath;
  const pick = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)]!;
  let next = source.nextObjectId(documentPath);
  /** @param step - Label. @returns One replacement of a random drawing. */
  const replace = (step: string): OFDReplaceTextObjectsChange => {
    const anchor = pick(keys), own = (JSON.parse(anchor) as string[])[2]!;
    const object = { id: String(next += 1), templateKey: anchor, size: 4, boundary: { x: 20 + random() * 50, y: 30 + random() * 200, width: 60, height: 8 },
      codes: [{ text: step, x: 0, y: 4, deltaX: [4] }] };
    return { type: "replace-text-objects", anchorKey: anchor, keys: random() < 0.6 ? [anchor] : [], objects: random() < 0.3 ? [{ ...object, id: own }, object] : [object] };
  };
  const prefix: OFDSourceChange[] = [], suffix: OFDSourceChange[] = [];
  for (let step = 0, count = 1 + Math.floor(random() * 5); step < count; step++) {
    if (random() < 0.5) {
      const key = pick(keys), object = source.getObject(key)!;
      prefix.push({ type: "set-boundary", key, boundary: { ...object.boundary, x: object.boundary.x + random() * 5 } });
    } else prefix.push(replace(`A${step}`));
  }
  for (let step = 0, count = Math.floor(random() * 5); step < count; step++) {
    const kind = random();
    if (kind < 0.5) suffix.push(replace(`B${step}`));
    else if (kind < 0.8) suffix.push({ type: "set-custom-data", documentPath, namespace: `https://example.test/${Math.floor(random() * 3)}`, value: `v${step}` });
    else suffix.push({ type: "remove-objects", keys: [pick(keys)] });
  }
  return { prefix, suffix };
}

/** @param apply - Produces a revision. @returns Saved bytes, or the refusal. */
function outcome(apply: () => OFDSourceDocument): { bytes: string } | { refused: string } {
  try { return { bytes: Buffer.from(apply().save()).toString("base64") }; }
  catch (error) { return { refused: error instanceof Error ? error.message : String(error) }; }
}

afterEach(() => { setOFDSourceApplyReuse(true); vi.restoreAllMocks(); });

describe("a revision reusing the change list it applied last", () => {
  it.each(Array.from({ length: 200 }, (_, index) => index + 1))("saves the same bytes, and refuses the same lists, as applying the whole list at once (seed %i)", async seed => {
    const original = await fixture(), { prefix, suffix } = lists(openOFDSource(original), seeded(seed)), whole = [...prefix, ...suffix];
    setOFDSourceApplyReuse(false);
    const once = outcome(() => openOFDSource(original).apply(whole));
    setOFDSourceApplyReuse(true);
    const reused = outcome(() => {
      const source = openOFDSource(original);
      try { source.apply(prefix); } catch { /* A refused prefix leaves nothing to reuse. */ }
      return source.apply(whole);
    });
    expect(reused).toEqual(once);
  });

  it("covers lists that are written and lists that are refused, with structure added after the prefix", async () => {
    const original = await fixture(), counts = { written: 0, refused: 0, continued: 0 };
    for (let seed = 1; seed <= 200; seed++) {
      const { prefix, suffix } = lists(openOFDSource(original), seeded(seed)), result = outcome(() => openOFDSource(original).apply([...prefix, ...suffix]));
      if ("refused" in result) counts.refused++; else { counts.written++; if (suffix.length) counts.continued++; }
    }
    expect(counts.written).toBeGreaterThan(60);
    expect(counts.refused).toBeGreaterThan(10);
    expect(counts.continued).toBeGreaterThan(40);
  });

  it("applies only the added structure when the list continues the last one", async () => {
    const original = await fixture(), source = openOFDSource(original), { prefix } = lists(source, seeded(7));
    const structure = vi.spyOn(revision, "applySourceStructure");
    const snapshot = source.apply(prefix);
    const added: OFDSourceChange = { type: "set-custom-data", documentPath: source.pages[0]!.documentPath, namespace: "https://example.test/record", value: "1" };
    expect(source.apply(prefix)).toBe(snapshot);
    structure.mockClear();
    const committed = source.apply([...prefix, added]);
    expect(structure.mock.calls.map(([, changes]) => changes)).toEqual([[added]]);
    expect(committed.readCustomData(source.pages[0]!.documentPath, "https://example.test/record")).toBe("1");
  });

  it("applies the whole list when the added part assigns fields", async () => {
    const original = await fixture(), source = openOFDSource(original), key = source.objects.find(object => object.text)!.key;
    const prefix: OFDSourceChange[] = [{ type: "set-custom-data", documentPath: source.pages[0]!.documentPath, namespace: "https://example.test/a", value: "1" }];
    source.apply(prefix);
    const structure = vi.spyOn(revision, "applySourceStructure");
    source.apply([...prefix, { type: "set-boundary", key, boundary: { ...source.getObject(key)!.boundary, x: 1 } }]);
    expect(structure.mock.calls.map(([, changes]) => changes.length)).toEqual([1]);
  });
});
