import { expect, it } from "vitest";
import type { QuireMountedTableChromeFragment } from "@quirekit/core";
import { editorUITableKeyboardNeighbor, editorUITablePointerNeighbor, projectEditorUITableBoundaries } from "./neighborhood";
import { createEditorUITableInsertionLabel, createEditorUITableResizeLabel } from "./label";

const tableRect = { top: 30, left: 10, right: 190, bottom: 90 };
const base = { tablePos: 1, rect: tableRect, semanticCellIds: [] };
const fragment: QuireMountedTableChromeFragment = {
  tableRect, fragmentId: "page-2", guides: [],
  menu: { ...base, id: "menu", kind: "menu" }, corner: { ...base, id: "corner", kind: "table-corner" },
  rows: [4, 7].map((rowIndex, i) => ({ ...base, id: "r"+rowIndex, rowIndex, kind: "row-bar",
    rect: { ...tableRect, top: 30+30*i, bottom: 60+30*i } })),
  columns: [0, 1].map(columnIndex => ({ ...base, id: "c"+columnIndex, columnIndex, kind: "column-bar",
    rect: { ...tableRect, left: 10+90*columnIndex, right: 100+90*columnIndex } })),
  insertions: [4, 7, 8].map((boundaryIndex, i) => ({ ...base, id: "i"+boundaryIndex, boundaryIndex, kind: "insert-row",
    rect: { ...tableRect, top: 30+30*i, bottom: 30+30*i } })),
  resizes: [0, 1].map(i => ({ ...base, id: "d"+i, rowIndex: 7, kind: "resize-row",
    rect: { left: 10+90*i, right: 100+90*i, top: 90, bottom: 90 } }))
};

it("projects a scaled idle pointer to the closest mounted rail boundary without taking over a drag", () => {
  const bounds = { top: 50, left: 20, height: 120, width: 360 };
  const point = { buttons: 0, clientX: 222, clientY: 113 };
  expect(editorUITablePointerNeighbor(fragment, "row", bounds, point)).toEqual({ index: 7, boundaryIndex: 7 });
  expect(editorUITablePointerNeighbor(fragment, "row", bounds, { ...point, clientY: 160 })).toEqual({ index: 7, boundaryIndex: 8 });
  expect(editorUITablePointerNeighbor(fragment, "column", bounds, point)).toEqual({ index: 1, boundaryIndex: 2 });
  expect(editorUITablePointerNeighbor(fragment, "column", bounds, { ...point, buttons: 1 })).toBeUndefined();
});

it("roves by physical anchors and chooses the visible segment for the retained cross track", () => {
  expect(editorUITableKeyboardNeighbor(fragment, "row", 4, "ArrowDown")).toBe(7);
  expect(editorUITableKeyboardNeighbor(fragment, "row", 4, "ArrowLeft")).toBeUndefined();
  expect(editorUITableKeyboardNeighbor(fragment, "column", 0, "ArrowLeft")).toBe(0);
  const { insertion, resize } = projectEditorUITableBoundaries(fragment, "row", 7, 1, 8);
  expect(insertion?.id).toBe("i8");
  expect(resize?.id).toBe("d1");
  expect(createEditorUITableInsertionLabel("en", insertion!)).toBe("Insert row after row 8");
  expect(createEditorUITableResizeLabel("zh-CN", resize!)).toBe("调整第 8 行高");
});
