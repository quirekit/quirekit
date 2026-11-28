import { expect, it } from "vitest";
import { createOFDGridPath } from "./path";
import { mapOFDGridCells } from "./topology";
import { formatOFDPath } from "../../writer/format";

it("omits only merged interior edges and retains the rest of the native grid", () => {
  const cells = [{ row: 0, column: 0, rowSpan: 2 }, { row: 0, column: 1 }, { row: 1, column: 1 }];
  expect(mapOFDGridCells(2, 2, cells)).toEqual([0, 1, 0, 2]);
  expect(formatOFDPath(createOFDGridPath([12, 28], [30, 50], cells)))
    .toBe("M 0 0 L 80 0 M 30 12 L 80 12 M 0 40 L 80 40 M 0 0 L 0 40 M 30 0 L 30 40 M 80 0 L 80 40");
  expect(createOFDGridPath([12, 28], [30, 50], [{ row: 0, column: 0, rowSpan: 2, columnSpan: 2 }])).toHaveLength(8);
});

it("rejects missing, overlapping, oversized and noninteger rectangles", () => {
  for (const cells of [[], [{ row: 0, column: 0 }], [{ row: 0, column: 0, rowSpan: 3, columnSpan: 2 }],
    [{ row: 0, column: 0, rowSpan: 2, columnSpan: 2 }, { row: 1, column: 1 }], [{ row: 0, column: 0, rowSpan: 1.5 }]]) {
    expect(() => createOFDGridPath([12, 28], [30, 50], cells)).toThrow();
  }
});
