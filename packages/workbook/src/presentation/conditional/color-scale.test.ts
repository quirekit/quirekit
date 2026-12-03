import { expect, it, vi } from "vitest";
import { createWorkbookDataColorReader } from "../../data/conditional-colors";
import { parseWorkbookRange } from "../../model/range";
import type { WorkbookAddress, WorkbookCellResult } from "../../model/types";
import type { WorkbookConditionalFormat } from "./types";

it("reads the full color distribution once across disjoint visible selections", () => {
  const sheetId = "orders";
  const rule: WorkbookConditionalFormat = { id: "scale", style: {}, stopIfTrue: false,
    ranges: [parseWorkbookRange(sheetId, "A1:A51"), parseWorkbookRange(sheetId, "B1:B51")],
    predicate: { kind: "colorScale", stops: [{ type: "minimum", color: "#101010" }, { type: "maximum", color: "#D8D8D8" }] } };
  /** @param point - Cell in the two source ranges. @returns Its numeric projection at the held revision. */
  const result = vi.fn(({ row, column }: WorkbookAddress): WorkbookCellResult => ({ status: "value", value: row + column * 50 }));
  const { conditional } = createWorkbookDataColorReader({ sheetId, rules: [rule], result, format: () => ({}), formulaMatches: () => undefined });
  expect(conditional({ sheetId, row: 0, column: 0 }, "fill")).toBe("#101010");
  expect(result).toHaveBeenCalledTimes(103);
  expect(conditional({ sheetId, row: 50, column: 1 }, "fill")).toBe("#D8D8D8");
  expect(conditional({ sheetId, row: 50, column: 0 }, "fill")).toBe("#747474");
  expect(conditional({ sheetId, row: 1, column: 3 }, "fill")).toBeUndefined();
  expect(conditional({ sheetId, row: 49, column: 0 }, "font")).toBeUndefined();
  expect(result).toHaveBeenCalledTimes(105);
});
