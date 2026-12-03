import type { WorkbookColumnAppearance, WorkbookSheetAppearance } from "../types";
import { workbookOutlineHidden } from "../outline/model";
import { workbookDimensionAt } from "./spans";
import type { WorkbookAxisDimension, WorkbookDimensionAxis, WorkbookDimensionSpan, WorkbookWorksheetDimensions } from "./types";

/** @param appearance - Retained layout at the same revision. @param dimensions - Committed overrides.
 * @param axis - Position's axis. @param index - Zero-based position. @returns Effective native sizes and manual visibility. */
export function resolveWorkbookDimension(appearance: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions,
  axis: WorkbookDimensionAxis, index: number): WorkbookAxisDimension {
  const row = axis === "row";
  const edit = workbookDimensionAt(row ? dimensions.rows : dimensions.columns, index);
  const base = row ? appearance?.rows.get(index) : sourceColumn(appearance?.columns, index);
  const sourceSize = base?.size ?? (row ? appearance?.defaultRowHeight : appearance?.defaultColumnWidth);
  const size = edit?.size ?? (row && sourceSize !== undefined ? sourceSize * 3 / 4 : sourceSize);
  const autoHeight = row && edit?.size === undefined && (base?.size === undefined || base.autoHeight);
  return { ...(size !== undefined && { size }), ...(autoHeight && { autoHeight: true }), hidden: edit?.hidden ?? base?.hidden ?? false };
}

/** @param columns - Retained source records. @param index - Zero-based column.
 * @returns The effective record in the same order as the renderer. */
function sourceColumn(columns: readonly WorkbookColumnAppearance[] | undefined, index: number): WorkbookColumnAppearance | undefined {
  if (!columns) return undefined;
  for (let cursor = columns.length - 1; cursor >= 0; cursor--) {
    const span = columns[cursor]!;
    if (span.first <= index && span.last >= index) return span;
  }
}

/** @param appearance - Source row layout at the same coordinates. @param overrides - Ordered row overrides.
 * @returns Only manual hidden positions, without including the filter mask. */
export function workbookManualHiddenRows(appearance: WorkbookSheetAppearance | undefined, overrides: readonly WorkbookDimensionSpan[]): Set<number> {
  const hidden = new Set<number>();
  for (const [row, layout] of appearance?.rows ?? []) if (layout.hidden) hidden.add(row);
  for (const span of overrides) {
    if (span.hidden === undefined) continue;
    for (let row = span.first; row <= span.last; row++) {
      if (span.hidden) hidden.add(row);
      else hidden.delete(row);
    }
  }
  return hidden;
}

/** @param appearance - Retained row geometry. @param dimensions - Committed effective layout.
 * @returns Hidden rows for calculations that exclude both manual and outline-hidden details. */
export function workbookLayoutHiddenRows(appearance: WorkbookSheetAppearance | undefined, dimensions: WorkbookWorksheetDimensions | undefined): Set<number> {
  const hidden = workbookManualHiddenRows(appearance, dimensions?.rows ?? []);
  for (const { first, last } of workbookOutlineHidden(dimensions?.outline?.row)) {
    for (let row = first; row <= last; row++) hidden.add(row);
  }
  return hidden;
}

/** @param width - XLSX column width in digit units. @param digitWidth - Pixel width of the widest digit in Normal.
 * @returns Worksheet column size in pixels, before zoom and visibility. */
export function workbookColumnPixels(width: number, digitWidth: number): number {
  return Math.max(1, Math.trunc(((256 * width + Math.trunc(128 / digitWidth)) / 256) * digitWidth));
}
