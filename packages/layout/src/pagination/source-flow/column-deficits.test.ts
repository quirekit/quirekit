import { describe, expect, it } from "vitest";
import type { QuirePageFragment } from "../types";
import { createQuireColumnWidthExclusions, hasQuireUnequalColumns, resolveQuireColumnWidthDeficits, resolveQuireColumnWidthSlots } from "./column-deficits";

/** @param width - Column width. @param y - Source-flow top. @param height - Source-flow height. @returns Accepted column fragment. */
function column(width: number, y: number, height: number) {
  const rect = { x: 0, y: 0, width, height };
  return { columnIndex: 0, range: { from: 0, to: 1 }, bodyRect: rect, rect, sourceFlowY: y, sourceFlowHeight: height };
}

describe("column width deficits", () => {
  it("detects unequal templates", () => {
    expect(hasQuireUnequalColumns({ columns: [{ offset: 0, width: 60 }, { offset: 80, width: 120 }], separator: false, measureWidth: 120 })).toBe(true);
    expect(hasQuireUnequalColumns({ columns: [{ offset: 0, width: 90 }, { offset: 110, width: 90 }], separator: false, measureWidth: 90 })).toBe(false);
  });

  it("removes the line end of narrower columns relative to each textblock", () => {
    const pages = [{ columns: [column(60, 0, 100), column(120, 100, 80)] }] as unknown as QuirePageFragment[];
    const deficits = resolveQuireColumnWidthDeficits(pages, { columns: [{ offset: 0, width: 60 }, { offset: 80, width: 120 }], separator: false, measureWidth: 120 });
    expect(deficits).toEqual([{ y: 0, height: 100, deficit: 60 }]);
    const [exclusion] = createQuireColumnWidthExclusions(deficits, { x: 10, y: 40, width: 110, height: 200 });
    expect(exclusion!.rect).toEqual({ x: 50, y: -40, width: 60, height: 100 });
    expect(createQuireColumnWidthExclusions(deficits, { x: 0, y: 120, width: 120, height: 20 })).toEqual([]);
  });

  it("sizes a whole block to the narrowest column holding it", () => {
    const template = { columns: [{ offset: 0, width: 60 }, { offset: 80, width: 120 }], separator: false, measureWidth: 120 };
    const deficits = [{ y: 0, height: 100, deficit: 60 }, { y: 200, height: 50, deficit: 30 }];
    const width = (y: number, height: number) => resolveQuireColumnWidthSlots(deficits, template, { x: 0, y, width: 60, height })?.rows[0]![0]!.width;
    expect([width(40, 20), width(90, 150), width(210, 10), width(100, 100)]).toEqual([60, 60, 90, undefined]);
  });
});
