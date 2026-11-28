import { describe, expect, it } from "vitest";
import { resolveQuireTableCellAlignmentOffset, resolveQuireTableCellPartShift } from "./part-alignment";
import type { QuireTableCellGeometry } from "../types";

describe("vertical alignment of a cell in the parts of a divided row", () => {
  // A 400px content area holding 20px of content: centred 190px down, bottom-aligned 380px down.
  const centred = createCell("center", 190);
  const bottom = createCell("bottom", 380);

  it("keeps the whole-row alignment when the row sits on one page", () => {
    expect(resolveQuireTableCellPartShift(centred, { top: 0, bottom: 400 })).toBe(0);
    expect(resolveQuireTableCellPartShift(bottom, { top: -10, bottom: 410 })).toBe(0);
  });

  it("aligns the content within the first part when the row breaks", () => {
    // The first part ends at 100: centred content moves to (100 - 20) / 2 = 40, bottom content to 80.
    expect(190 + resolveQuireTableCellPartShift(centred, { top: 0, bottom: 100 })).toBe(40);
    expect(380 + resolveQuireTableCellPartShift(bottom, { top: 0, bottom: 100 })).toBe(80);
  });

  it("starts at the top of a later part", () => {
    expect(190 + resolveQuireTableCellPartShift(centred, { top: 100, bottom: 400 })).toBe(0);
  });

  it("fills the first part with content that goes on to the next page", () => {
    // Centred 100px down leaves 200px of content, more than the 150px first part holds.
    const tall = createCell("center", 100);
    expect(100 + resolveQuireTableCellPartShift(tall, { top: 0, bottom: 150 })).toBe(0);
  });

  it("leaves top-aligned cells and cells spanning rows where layout put them", () => {
    expect(resolveQuireTableCellPartShift(createCell("top", 0), { top: 0, bottom: 100 })).toBe(0);
    const spanning = { ...centred, gridRect: { ...centred.gridRect, rowSpan: 2 } };
    expect(resolveQuireTableCellAlignmentOffset(spanning)).toBe(0);
    expect(resolveQuireTableCellPartShift(spanning, { top: 0, bottom: 100 })).toBe(0);
  });
});

/**
 * Creates a single-row cell whose 400px content area starts at y = 0.
 *
 * @param verticalAlign - Vertical alignment.
 * @param offset - Whole-row alignment offset applied by table layout.
 * @returns Cell geometry.
 */
function createCell(
  verticalAlign: QuireTableCellGeometry["verticalAlign"],
  offset: number
): QuireTableCellGeometry {
  const contentRect = { x: 0, y: 0, width: 100, height: 400 };
  return {
    id: "cell",
    semanticCellId: "cell",
    originExplicitCellId: "cell",
    explicitCellIds: ["cell"],
    originCellPos: 1,
    range: { from: 1, to: 5 },
    shading: null,
    borders: null,
    cellMargins: null,
    verticalAlign,
    gridRect: { startRow: 0, rowSpan: 1, startColumn: 0, columnSpan: 1 },
    rect: contentRect,
    contentRect,
    ...(offset === 0 ? {} : { contentLayoutRect: { ...contentRect, y: offset, height: 400 - offset } })
  };
}
