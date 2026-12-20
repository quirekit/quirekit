import { describe, expect, it } from "vitest";
import { createQuireSpannedContainerBox } from "../../../../spans";
import { createQuireChildSpanList, type QuireChildSpanWork } from "@quirekit/layout/block-flow";
import type { QuireLayoutBox } from "../../../types";
import { containsQuireFloatingTable } from "./floating-table";

describe("floating table descendant lookup", () => {
  it.each([false, true])("reads moved span children from their origin boxes with floating=%s", floating => {
    const source: QuireLayoutBox[] = Array.from({ length: 6 }, (_, index) => leaf(`p-${index}`));
    if (floating) source[4] = { ...leaf("table"), table: { floating: {} } } as unknown as QuireLayoutBox;
    const { box, work } = createSpannedSection(source);

    expect(containsQuireFloatingTable(box)).toBe(floating);
    expect(work).toEqual({ placed: 0, arrays: 0 });
  });
});

/**
 * @param id - Box id.
 * @returns Plain leaf layout box.
 */
function leaf(id: string): QuireLayoutBox {
  return { id, range: { from: 0, to: 1 }, rect: { x: 0, y: 0, width: 10, height: 10 } };
}

/**
 * Creates a section whose second run moved after an edit, so its children need placement.
 *
 * @param source - Origin child boxes.
 * @returns The spanned section and the list's work counters.
 */
function createSpannedSection(source: readonly QuireLayoutBox[]): { box: QuireLayoutBox; work: QuireChildSpanWork } {
  const work: QuireChildSpanWork = { placed: 0, arrays: 0 };
  const list = createQuireChildSpanList([
    { source, sourceStart: 0, count: 2, positionDelta: 0, flowDelta: 0, indexDelta: 0, stable: true },
    { source, sourceStart: 2, count: 4, positionDelta: 1, flowDelta: 12, indexDelta: 0, stable: true }
  ], { shift: (item, delta) => ({ ...item, range: { from: item.range.from + delta, to: item.range.to + delta } }), placements: new WeakMap(), work });
  return { box: createQuireSpannedContainerBox(leaf("section"), list), work };
}
