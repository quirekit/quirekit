import { expect, it, vi } from "vitest";
import { workbookCenterAcrossSpans } from "./center-across";
import type { WorkbookCenteredTextRole } from "./types";

it("starts a separate span at each value and stops at different formats or worksheet objects", () => {
  const cells: WorkbookCenteredTextRole[] = ["anchor", "anchor", "blank", "blank", "stop", "blank", "anchor", "stop"];
  expect(workbookCenterAcrossSpans(0, 7, 0, 7, column => cells[column]!)).toEqual([
    { startColumn: 0, endColumn: 0 }, { startColumn: 1, endColumn: 3 }, { startColumn: 6, endColumn: 6 }
  ]);
});

it("reads offscreen anchors and continuation cells only within the output authority", () => {
  const read = vi.fn((column: number): WorkbookCenteredTextRole => {
    if (column === 2 || column === 7) return "anchor";
    return column >= 3 && column <= 8 ? "blank" : "stop";
  });
  expect(workbookCenterAcrossSpans(0, 9, 4, 5, read)).toEqual([{ startColumn: 2, endColumn: 6 }]);
  expect(read.mock.calls.every(([column]) => column >= 2 && column <= 7)).toBe(true);
  read.mockClear();
  expect(workbookCenterAcrossSpans(4, 8, 5, 8, read)).toEqual([{ startColumn: 7, endColumn: 8 }]);
  expect(read.mock.calls.every(([column]) => column >= 4 && column <= 8)).toBe(true);
});
