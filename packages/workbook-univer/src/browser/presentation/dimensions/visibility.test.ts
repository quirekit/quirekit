// @vitest-environment happy-dom

import type { WorkbookWorksheetDimensions } from "@quirekit/workbook";
import { expect, it, vi } from "vitest";
import { gridLayout } from "../sheet";
import { gridVisibilityDeltas } from "./visibility";

const sheetId = "orders";
const empty: WorkbookWorksheetDimensions = { rows: [], columns: [] };

it("keeps the last imported column run as the basis for undo without expanding a default tail", () => {
  const { base, settings } = gridLayout({}, {
    rows: new Map([[4, { hidden: true }]]), showGridlines: true, cellStyles: {}, merges: [],
    columns: [{ first: 1, last: 4, hidden: true, size: 20 }, { first: 2, last: 3 }, { first: 4, last: 16383 }]
  }, 8, 1, [0, 0], [], [], { rows: [{ first: 4, last: 4, hidden: false }], columns: [{ first: 1, last: 1, hidden: false }] });
  expect([...base.hiddenColumns]).toEqual([1]);
  expect([...base.hiddenRows]).toEqual([4]);
  expect(Object.keys(base.columnWidths)).toEqual(["1"]);
  expect(Object.keys(settings.columnData)).toEqual(["1"]);
  expect(settings.columnCount).toBe(80);
});

it("separates explicit unhiding from file visibility and restores only affected columns on undo", () => {
  const after = { ...empty, columns: [{ first: 1, last: 7, hidden: false }, { first: 8, last: 12, hidden: true }] };
  const imported = new Set([2, 3, 5, 8, 9, 11]);
  const changes = [
    { first: 2, last: 3, hidden: false }, { first: 5, last: 5, hidden: false },
    { first: 10, last: 10, hidden: true }, { first: 12, last: 12, hidden: true }
  ];
  expect(gridVisibilityDeltas({ sheetId, before: empty, after }, "column", imported)).toEqual(changes);
  expect(gridVisibilityDeltas({ sheetId, before: after, after: empty }, "column", imported))
    .toEqual(changes.map(span => ({ ...span, hidden: !span.hidden })));
});

it("opens only details outside remaining folds, imported and manually hidden rows", () => {
  const outer = { first: 2, last: 9, level: 1 }, inner = { first: 4, last: 6, level: 2 };
  const row = { summaryBefore: false, levels: [{ ...outer, last: 3 }, inner, { ...outer, first: 7 }], collapsed: [outer, inner] };
  const rows = [{ first: 3, last: 3, hidden: true }, { first: 7, last: 7, hidden: false }];
  const before = { rows, columns: [], outline: { row } };
  const after = { ...before, outline: { row: { ...row, collapsed: [inner] } } };
  const imported = new Set([7, 8]);
  expect(gridVisibilityDeltas({ sheetId, before, after }, "row", imported)).toEqual([
    { first: 2, last: 2, hidden: false }, { first: 7, last: 7, hidden: false }, { first: 9, last: 9, hidden: false }
  ]);
  expect(gridVisibilityDeltas({ sheetId, before, after: { ...before, rows: [] } }, "row", imported)).toEqual([]);
});

it("does not inspect unchanged ranges or distant gaps when a single hidden flag moves", () => {
  const stable = { first: 1, last: 900000, hidden: true };
  const before = { ...empty, rows: [stable, { first: 999998, last: 999998, hidden: true }] };
  const after = { ...empty, rows: [{ ...stable, size: 24 }, { first: 999999, last: 999999, hidden: true }] };
  const source = new Set([5]);
  const has = vi.spyOn(source, "has");
  expect(gridVisibilityDeltas({ sheetId, before, after }, "row", source)).toEqual([
    { first: 999998, last: 999998, hidden: false }, { first: 999999, last: 999999, hidden: true }
  ]);
  expect(has).toHaveBeenCalledTimes(2);
});
