import { describe, expect, it } from "vitest";
import { buildQuireTablePaintModel } from "@quirekit/layout/table";
import { createQuireTablePaintModelStore } from "./store";
import type { QuireTableLayoutSnapshot } from "../types";

/**
 * Creates a one-row, two-cell page fragment at a document offset.
 *
 * @param offset - Document position added to every range.
 * @param fill - Optional background of the first cell.
 * @returns Page-projected table snapshot.
 */
function createFragment(offset: number, fill?: string): QuireTableLayoutSnapshot {
  const cell = (column: number) => ({
    id: `t:cell-0-${column}`, semanticCellId: `s:${column}`, originExplicitCellId: `c:${column}`,
    explicitCellIds: [`c:${column}`], originCellPos: 2 + column * 6,
    range: { from: offset + 2 + column * 6, to: offset + 6 + column * 6 },
    shading: null, backgroundColor: column === 0 && fill !== undefined ? fill : null,
    borders: null, cellMargins: null, preferredWidth: null,
    gridRect: { startRow: 0, rowSpan: 1, startColumn: column, columnSpan: 1 },
    rect: { x: 10 + column * 150, y: 20, width: 150, height: 28 },
    contentRect: { x: 15 + column * 150, y: 25, width: 140, height: 18 },
    contentChildren: []
  });
  return {
    tableId: "t", geometryId: "t", fragmentId: "t#p1",
    tableRange: { from: offset, to: offset + 14 },
    style: { backgroundColor: null, borderColor: "#000000", borderWidth: 1 },
    borders: null,
    rect: { x: 10, y: 20, width: 300, height: 28 },
    tracks: [{ id: "t:col-0", columnIndex: 0, x: 10, width: 150 }, { id: "t:col-1", columnIndex: 1, x: 160, width: 150 }],
    rows: [{ id: "t:row-0", sourceRowId: "row:0", rowIndex: 0, isHeader: false, cantSplit: false, range: { from: offset + 1, to: offset + 13 }, rect: { x: 10, y: 20, width: 300, height: 28 } }],
    cells: [cell(0), cell(1)],
    hitTargets: []
  } as unknown as QuireTableLayoutSnapshot;
}

describe("table paint model store", () => {
  it("reuses a page fragment's model after typing ahead of it moved only its document ranges", () => {
    const store = createQuireTablePaintModelStore();
    const before = store.read(createFragment(0));
    const moved = createFragment(5);

    expect(store.read(moved)).toBe(before);
    expect(before).toEqual(buildQuireTablePaintModel(moved));
  });

  it("rebuilds when a background, which carries its range into paint, moved", () => {
    const store = createQuireTablePaintModelStore();
    const before = store.read(createFragment(0, "#ff0000"));
    const moved = createFragment(5, "#ff0000");
    const after = store.read(moved);

    expect(after).not.toBe(before);
    expect(after).toEqual(buildQuireTablePaintModel(moved));
  });
});
