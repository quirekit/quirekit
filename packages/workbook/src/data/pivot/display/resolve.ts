import { pivotDivisionError, workbookPivotFinite } from "../calculated/operations";
import type { WorkbookPivotNumericResult } from "../calculated/types";
import type { WorkbookPivotGroup, WorkbookPivotLayout, WorkbookPivotResultValue } from "../types";
import type { WorkbookPivotDisplayAxis, WorkbookPivotSummaryReader } from "./types";

/** @param layout - Expanded native layout after all grouping projections.
 * @returns Extra prefixes to aggregate without adding visible result rows or columns. */
export function workbookPivotDisplayDepths(layout: WorkbookPivotLayout) {
  const rows = new Set<number>();
  const columns = new Set<number>();
  for (const { display } of layout.values) {
    switch (display?.mode) {
      case "percentOfRow": columns.add(0); break;
      case "percentOfCol": rows.add(0); break;
      case "percentOfTotal":
      case "index": rows.add(0); columns.add(0); break;
      case "percentOfParentRow":
        for (let depth = 0; depth < layout.rowFields.length; depth++) rows.add(depth);
        break;
      case "percentOfParentCol":
        for (let depth = 0; depth < layout.columnFields.length; depth++) columns.add(depth);
        break;
      case "percentOfParent": {
        const row = layout.rowFields.indexOf(display.baseField);
        if (row >= 0) rows.add(row + 1);
        else columns.add(layout.columnFields.indexOf(display.baseField) + 1);
        break;
      }
    }
  }
  return { rows, columns };
}

/** @param value - Visible summary, if any. @param base - Matching aggregate.
 * @returns A ratio, an absent comparison or a native division error. */
function ratio(value: number | null, base: WorkbookPivotNumericResult): WorkbookPivotResultValue {
  if (base === null) return null;
  if (typeof base !== "number") return base;
  return base === 0 ? pivotDivisionError : workbookPivotFinite((value ?? 0) / base);
}

/** @param layout - Expanded grouping and measure settings. @param rows - Stable row prefixes.
 * @param columns - Stable column prefixes. @param read - Statistics over the filtered records.
 * @param sourceWidth - First calculated field index.
 * @returns A function that resolves a visible value independently of how the Values axis is placed. */
export function workbookPivotResultReader(layout: WorkbookPivotLayout, rows: WorkbookPivotDisplayAxis,
  columns: WorkbookPivotDisplayAxis, read: WorkbookPivotSummaryReader, sourceWidth: number) {
  const parentBases = layout.values.map(({ display }) => {
    if (display?.mode !== "percentOfParent") return undefined;
    const row = layout.rowFields.indexOf(display.baseField);
    return row >= 0 ? { axis: "row" as const, depth: row + 1 }
      : { axis: "column" as const, depth: layout.columnFields.indexOf(display.baseField) + 1 };
  });

  /** @param row - Visible row group. @param column - Visible column group. @param measure - Summary position.
   * @returns Stored numeric, blank or error result. */
  return (row: WorkbookPivotGroup, column: WorkbookPivotGroup, measure: number): WorkbookPivotResultValue => {
    if (layout.values[measure]!.field < sourceWidth && row.subtotal && row.subtotal !== "automatic" && column.subtotal && column.subtotal !== "automatic"
      && row.subtotal !== column.subtotal) return null;
    const value = read(row, column, measure);
    if (value && typeof value !== "number") return value;
    switch (layout.values[measure]!.display?.mode) {
      case undefined: return value;
      case "percentOfRow": return ratio(value, read(row, columns.grand, measure));
      case "percentOfCol": return ratio(value, read(rows.grand, column, measure));
      case "percentOfTotal": return ratio(value, read(rows.grand, columns.grand, measure));
      case "percentOfParentRow":
        return ratio(value, read(rows.ancestor(row, Math.max(0, row.items.length - 1)), column, measure, "row"));
      case "percentOfParentCol":
        return ratio(value, read(row, columns.ancestor(column, Math.max(0, column.items.length - 1)), measure, "column"));
      case "percentOfParent": {
        const { axis, depth } = parentBases[measure]!;
        if (axis === "row") {
          return row.items.length < depth ? null : ratio(value, read(rows.ancestor(row, depth), column, measure, "row"));
        }
        return column.items.length < depth ? null : ratio(value, read(row, columns.ancestor(column, depth), measure, "column"));
      }
      case "index": {
        const rowTotal = read(row, columns.grand, measure), columnTotal = read(rows.grand, column, measure);
        const total = read(rows.grand, columns.grand, measure);
        if (rowTotal === null || columnTotal === null || total === null) return null;
        if (typeof rowTotal !== "number") return rowTotal;
        if (typeof columnTotal !== "number") return columnTotal;
        if (typeof total !== "number") return total;
        if (rowTotal === 0 || columnTotal === 0) return pivotDivisionError;
        return value ? workbookPivotFinite((value / rowTotal) * (total / columnTotal)) : 0;
      }
    }
  };
}
