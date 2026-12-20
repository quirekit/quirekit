import { BooleanNumber } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { SetWorksheetColWidthMutation, SetWorksheetRowHeightMutation, SetWorksheetRowIsAutoHeightMutation } from "@univerjs/sheets";
import { workbookDimensionVisibilityOrOutlineChanged, type WorkbookDimensionSpan, type WorkbookWorksheetDimensionChange } from "@quirekit/workbook";
import { extendGridTo } from "../../selection";
import type { UniverGridWorkbook } from "../../types";
import { readGridScrollAnchor, scrollGridToAnchor } from "../viewport/scroll";
import { gridDimensionSizeDeltas } from "./delta";
import type { GridBaseAxisSizes } from "./types";
import { gridDimensionPixels } from "./units";
import { gridVisibilityDeltas, replayGridVisibility } from "./visibility";

/**
 * @param api - Mounted grid projection service.
 * @param workbook - Its existing workbook facade.
 * @param baseSizes - Imported sizes at the coordinates of this projection.
 * @param digitWidth - The effective Normal-font digit width in sheet pixels.
 * @returns A local layout replay for size, visibility and outline revisions.
 */
export function createGridResizeReplay(api: FUniver, workbook: UniverGridWorkbook, baseSizes: ReadonlyMap<string, GridBaseAxisSizes>,
  digitWidth: number) {
  const unitId = workbook.getId();

  /**
   * @param changes - Committed dimension changes, including undo and redo.
   * @returns Whether every changed axis was installed on the current native projection.
   */
  return (changes: readonly WorkbookWorksheetDimensionChange[]): boolean => {
    const active = workbook.getActiveSheet().getSheetId();
    for (const change of changes) {
      const { sheetId: subUnitId, before, after } = change;
      const sheet = workbook.getSheetBySheetId(subUnitId);
      const base = baseSizes.get(subUnitId);
      if (!sheet || !base) return false;
      const rows = gridDimensionSizeDeltas(before.rows, after.rows);
      const columns = gridDimensionSizeDeltas(before.columns, after.columns);
      const visibility = workbookDimensionVisibilityOrOutlineChanged(before, after);
      if (!rows.length && !columns.length && !visibility) continue;
      const rowFlags = visibility ? gridVisibilityDeltas(change, "row", base.hiddenRows) : [];
      const columnFlags = visibility ? gridVisibilityDeltas(change, "column", base.hiddenColumns) : [];
      // Visibility changes restore the logical selection and camera together after the filter mask is installed.
      const visible = !visibility && active === subUnitId ? sheet.getVisibleRange() : null;
      const anchor = visible ? readGridScrollAnchor(sheet) : undefined;
      const { defaultColumnWidth, defaultRowHeight } = sheet.getSheet().getConfig();
      const ids = { unitId, subUnitId };
      extendGridTo(sheet,
        Math.max(rows.at(-1)?.last ?? -1, (rowFlags.at(-1)?.last ?? -1) + 1, after.outline?.row?.levels.at(-1)?.last ?? -1),
        Math.max(columns.at(-1)?.last ?? -1, (columnFlags.at(-1)?.last ?? -1) + 1, after.outline?.column?.levels.at(-1)?.last ?? -1));

      // Send one range mutation per changed axis. Undo of a size override restores the imported or sheet default.
      if (columns.length) {
        const colWidth: Record<number, number> = {};
        for (const span of columns) {
          const fixedSize = gridFixedPixels(span, "column", digitWidth);
          for (let index = span.first; index <= span.last; index++) colWidth[index] = fixedSize ?? base.columnWidths[index] ?? defaultColumnWidth;
        }
        const ranges = columns.map(({ first, last }) => ({ startColumn: first, endColumn: last, startRow: 0, endRow: 0 }));
        if (!api.syncExecuteCommand(SetWorksheetColWidthMutation.id, { ...ids, ranges, colWidth })) return false;
      }
      if (rows.length) {
        const rowHeight: Record<number, number> = {};
        const autoHeightInfo: Record<number, BooleanNumber> = {};
        for (const span of rows) {
          const fixedSize = gridFixedPixels(span, "row", digitWidth);
          for (let index = span.first; index <= span.last; index++) {
            const source = base.rowHeights[index];
            rowHeight[index] = fixedSize ?? source ?? defaultRowHeight;
            const automatic = fixedSize === undefined && (source === undefined || base.automaticRows.has(index));
            autoHeightInfo[index] = automatic ? BooleanNumber.TRUE : BooleanNumber.FALSE;
          }
        }
        const ranges = rows.map(({ first, last }) => ({ startRow: first, endRow: last, startColumn: 0, endColumn: 0 }));
        if (!api.syncExecuteCommand(SetWorksheetRowIsAutoHeightMutation.id, { ...ids, ranges, autoHeightInfo })
          || !api.syncExecuteCommand(SetWorksheetRowHeightMutation.id, { ...ids, ranges, rowHeight })) return false;
      }

      if (rowFlags.length && !replayGridVisibility(api, unitId, subUnitId, "row", rowFlags)) return false;
      if (columnFlags.length && !replayGridVisibility(api, unitId, subUnitId, "column", columnFlags)) return false;

      // The same cell and clipping identify the visible origin after native geometry has changed.
      if (anchor) scrollGridToAnchor(api, unitId, sheet, anchor);
    }
    return true;
  };
}

/**
 * @param span - Changed interval with an optional fixed size.
 * @param axis - Unit of the fixed size.
 * @param digitWidth - Font measurement for width conversion.
 * @returns A fixed size in unscaled CSS pixels or undefined for source sizing.
 */
function gridFixedPixels({ size }: WorkbookDimensionSpan, axis: "row" | "column", digitWidth: number): number | undefined {
  return size === undefined ? undefined : gridDimensionPixels(axis, size, digitWidth);
}
