import { workbookColumns, workbookRows } from "../../model/range";
import { resolveWorkbookDimension, workbookColumnPixels } from "../dimensions/resolve";
import { defaultWorkbookDimensions, workbookDimensionAt } from "../dimensions/spans";
import type { WorkbookWorksheetDimensions } from "../dimensions/types";
import { workbookOutlineHidden } from "../outline/model";
import type { WorkbookDrawingPoint, WorkbookSheetAppearance } from "../types";
import type { WorkbookDrawingProjection } from "./types";

const emuPerPixel = 9525;
const referenceDigitWidth = 7;

/** @param points - Distinct row boundaries. @param value - A row index. @returns The index of the last boundary at or before that row. */
function runAt(points: readonly number[], value: number): number {
  let left = 0, right = points.length;
  while (left + 1 < right) {
    const mid = (left + right) >>> 1;
    if (points[mid]! <= value) left = mid;
    else right = mid;
  }
  return left;
}

/** @param appearance - Saved row layout. @param dimensions - Effective overrides.
 * @returns A sparse prefix lookup for absolute row offsets in EMUs. */
function rowOffsets(appearance: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions) {
  const hidden = workbookOutlineHidden(dimensions.outline?.row);
  const boundaries = new Set<number>([0]);
  for (const row of appearance?.rows.keys() ?? []) { boundaries.add(row); boundaries.add(row + 1); }
  for (const { first, last } of [...dimensions.rows, ...hidden]) { boundaries.add(first); boundaries.add(last + 1); }
  const rows = [...boundaries].sort((left, right) => left - right);
  const prefix: number[] = [0];
  const sizes: number[] = [];
  // Combine sparse row records and intervals without visiting untouched rows.
  for (const [index, row] of rows.entries()) {
    if (index) prefix.push(prefix[index - 1]! + (row - rows[index - 1]!) * sizes[index - 1]!);
    const metric = resolveWorkbookDimension(appearance, dimensions, "row", row);
    sizes.push(metric.hidden || workbookDimensionAt(hidden, row) ? 0
      : Math.round((metric.size ?? defaultWorkbookDimensions.row) * (4 / 3) * emuPerPixel));
  }
  return (row: number) => {
    const run = runAt(rows, row);
    return prefix[run]! + (row - rows[run]!) * sizes[run]!;
  };
}

/** @param appearance - Saved column layout. @param dimensions - Effective overrides. @param digitWidth - Normal font's digit width.
 * @returns A dense column prefix in EMUs, bounded by the spreadsheet column limit. */
function columnOffsets(appearance: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions, digitWidth: number): Float64Array {
  const standard = appearance?.defaultColumnWidth ?? defaultWorkbookDimensions.column;
  const widths = new Float64Array(workbookColumns);
  const hidden = new Uint8Array(workbookColumns);
  widths.fill(standard);
  for (const span of appearance?.columns ?? []) {
    widths.fill(span.size ?? standard, span.first, span.last + 1);
    hidden.fill(span.hidden ? 1 : 0, span.first, span.last + 1);
  }
  for (const span of dimensions.columns) {
    if (span.size !== undefined) widths.fill(span.size, span.first, span.last + 1);
    if (span.hidden !== undefined) hidden.fill(span.hidden ? 1 : 0, span.first, span.last + 1);
  }
  for (const { first, last } of workbookOutlineHidden(dimensions.outline?.column)) hidden.fill(1, first, last + 1);
  const prefix = new Float64Array(workbookColumns + 1);
  for (let column = 0; column < workbookColumns; column++) {
    prefix[column + 1] = prefix[column]! + (hidden[column] ? 0 : workbookColumnPixels(widths[column]!, digitWidth) * emuPerPixel);
  }
  return prefix;
}

/** @param count - Total cell count. @param offset - Cell origin by index, in EMUs.
 * @param pixels - Candidate coordinate. @returns A legal cell and its sub-cell offset. */
function marker(count: number, offset: (index: number) => number, pixels: number): readonly [number, number] {
  const coordinate = Math.max(0, Math.min(offset(count), Math.round(pixels * emuPerPixel)));
  let first = 0, last = count;
  while (first + 1 < last) {
    const mid = (first + last) >>> 1;
    if (offset(mid) <= coordinate) first = mid;
    else last = mid;
  }
  return [first, (coordinate - offset(first)) / emuPerPixel];
}

/** @param appearance - Imported baseline. @param dimensions - Staged row and column fields.
 * @param digitWidth - Trusted Normal font metric when preparing geometry in a browser.
 * @returns A deterministic headless projection for authorization and the saved fallback endpoints. */
export function createWorkbookDrawingProjection(appearance: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions,
  digitWidth = referenceDigitWidth): WorkbookDrawingProjection {
  const row = rowOffsets(appearance, dimensions);
  const columns = columnOffsets(appearance, dimensions, digitWidth);
  /** @param index - Column boundary. @returns Its absolute position in EMUs. */
  const column = (index: number) => columns[index]!;
  /** @param point - Cell marker. @returns Absolute CSS pixels in authored layout. */
  function position(point: WorkbookDrawingPoint) {
    return { x: column(point.column) / emuPerPixel + point.x, y: row(point.row) / emuPerPixel + point.y };
  }
  return {
    bounds({ from, to }) {
      const { x, y } = position(from);
      const end = position(to);
      return { x, y, width: end.x - x, height: end.y - y };
    },
    marker(point) {
      const [r, y] = marker(workbookRows, row, point.y);
      const [c, x] = marker(workbookColumns, column, point.x);
      return { row: r, column: c, x, y };
    }
  };
}
