import { expect, it } from "vitest";
import { parseWorkbookRange } from "../../model/range";
import type { WorkbookAddress, WorkbookCellResult, WorkbookValue } from "../../model/types";
import { createWorkbookConditionalBarReader } from "./data-bar";
import type { WorkbookConditionalDataBar, WorkbookConditionalFormat } from "./types";

const amounts = parseWorkbookRange("sample", "F2:F9");
const bar: WorkbookConditionalDataBar = { kind: "dataBar", minimum: { type: "automatic" }, maximum: { type: "automatic" },
  color: "#3869AF", negativeColor: "#C84752", axis: "automatic", gradient: false, showValue: false };
const rule = { id: "amounts", ranges: [amounts], predicate: bar, style: {}, stopIfTrue: false } as const;

/** @param row - Physical row. @returns Cell in the selected amount column. */
function address(row: number): WorkbookAddress { return { sheetId: "sample", row, column: 5 }; }

/** @param value - Typed authored or calculated value. @returns A numeric, text or empty result. */
function result(value: WorkbookValue | null): WorkbookCellResult { return { status: "value", value }; }

it("uses one shared scale, takes zero into account, and excludes text, booleans and blanks", () => {
  const values = [100, 115, -60, 143, 150, 162, "5000", true];
  let reads = 0;
  const reader = createWorkbookConditionalBarReader([rule], ({ row }) => {
    reads++;
    return result(values[row - 1] ?? null);
  }, () => undefined);
  const zero = 60 / 222;
  expect(reader.at(address(1), result(100))).toMatchObject({
    left: expect.closeTo(zero, 12), right: expect.closeTo(160 / 222, 12), axis: expect.closeTo(zero, 12),
    color: "#3869AF", showValue: false
  });
  expect(reader.at(address(3), result(-60))).toMatchObject({ left: 0, right: expect.closeTo(zero, 12), reversed: true, color: "#C84752" });
  expect(reader.at(address(6), result(162))?.right).toBe(1);
  expect(reader.at(address(7), result("5000"))).toBeUndefined();
  expect(reader.at(address(8), result(true))).toBeUndefined();
  expect(reader.at(address(0), result(null))).toBeUndefined();
  expect(reads).toBe(8);

  const positive = createWorkbookConditionalBarReader([rule], ({ row }) => result((row / 8) * 162), () => undefined);
  expect(positive.at(address(1), result(100))).toMatchObject({ left: 0, right: expect.closeTo(100 / 162, 12) });
});

it("supports midpoints, continuous signed scales, percent thresholds and preceding stopping rules", () => {
  const values = [-100, 0, 100, 200, null, null, "#NAME?", false];
  const midpoint = { ...bar, minimum: { type: "number", value: -100 }, maximum: { type: "number", value: 300 }, axis: "middle" } as const;
  const stop: WorkbookConditionalFormat = { ...rule, id: "blocking", predicate: { kind: "formula", formula: "=$B2=1" },
    style: { bold: true }, stopIfTrue: true };
  const mid = createWorkbookConditionalBarReader([stop, { ...rule, predicate: midpoint }], ({ row }) => result(values[row - 1] ?? null),
    id => id === "blocking" ? { 0: { 0: true } } : undefined);
  expect(mid.at(address(1))).toBeUndefined();
  expect(mid.at(address(2))).toMatchObject({ axis: 0.5, left: 0.5, right: 0.5 });
  expect(mid.at(address(3))).toMatchObject({ left: 0.5, right: expect.closeTo(2 / 3, 12) });
  expect(mid.at(address(4), result(-100))).toMatchObject({ left: expect.closeTo(1 / 3, 12), right: 0.5 });

  const continuous = { ...bar, minimum: { type: "percentile", value: 25 }, maximum: { type: "percent", value: 75 }, axis: "none" } as const;
  const reader = createWorkbookConditionalBarReader([{ ...rule, predicate: continuous }], ({ row }) => result(values[row - 1] ?? null), () => undefined);
  expect(reader.at(address(1))).toMatchObject({ left: 0, right: 0, axis: undefined });
  expect(reader.at(address(3))).toMatchObject({ left: 0, right: expect.closeTo(125 / 150, 12), axis: undefined });
  expect(reader.at(address(4))?.right).toBe(1);
});
