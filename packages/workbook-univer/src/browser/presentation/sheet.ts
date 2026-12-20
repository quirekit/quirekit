import { BooleanNumber, type ICellData, type IColumnData, type IObjectArrayPrimitiveType, type IObjectMatrixPrimitiveType, type IRowData } from "@univerjs/core";
import { defaultWorkbookDimensions, workbookColumns, workbookOutlineHidden, workbookRows, type WorkbookRange, type WorkbookSheetAppearance, type WorkbookWorksheetDimensions } from "@quirekit/workbook";
import type { WorkbookGridObject } from "../types";
import { gridColumnWidth, gridDimensionPixels } from "./dimensions/units";

/** @param source - Source style index. @param styleCount - Length of the resolved source table. @returns Shared Univer style ID. */
export function gridStyleId(source: number | undefined, styleCount: number): string | undefined {
  return source !== undefined && source < styleCount ? String(source) : undefined;
}

/** Populates renderer layout while retaining the sparse cell matrix for all visible formatting.
 * @param cellData - Transient renderer-owned content matrix.
 * @param appearance - Imported worksheet display, when a file is open.
 * @param digitWidth - Font measurement from the grid document.
 * @param styleCount - Length of the workbook's resolved source table.
 * @param lastCell - Furthest authored cell indexes.
 * @param drawings - Drawings in this worksheet.
 * @param merges - Authored merges, or retained geometry for a read-only layout.
 * @param dimensions - Authored size and visibility fields at this revision.
 * @returns Configured geometry and source sizes needed when an authored override is undone. */
export function gridLayout(
  cellData: IObjectMatrixPrimitiveType<ICellData>, appearance: WorkbookSheetAppearance | undefined,
  digitWidth: number, styleCount: number, lastCell: readonly [row: number, column: number],
  drawings: readonly WorkbookGridObject[], merges: readonly WorkbookRange[], dimensions?: WorkbookWorksheetDimensions
) {
  let [lastRow, lastColumn] = lastCell;
  const defaultColumnWidth = gridColumnWidth(appearance?.defaultColumnWidth ?? defaultWorkbookDimensions.column, digitWidth);
  const defaultRowHeight = appearance?.defaultRowHeight ?? gridDimensionPixels("row", defaultWorkbookDimensions.row, digitWidth);
  const rowData: IObjectArrayPrimitiveType<IRowData> = {}, columnData: IObjectArrayPrimitiveType<IColumnData> = {};
  const rowHeights: Record<number, number> = {}, columnWidths: Record<number, number> = {};
  const automaticRows = new Set<number>();
  const hiddenRows = new Set<number>(), hiddenColumns = new Set<number>();
  for (const [row, entry] of appearance?.rows ?? []) {
    rowData[row] = {
      ...(entry.size !== undefined && { h: entry.size, ia: entry.autoHeight ? BooleanNumber.TRUE : BooleanNumber.FALSE }),
      ...(entry.hidden && { hd: BooleanNumber.TRUE }),
      ...(entry.style !== undefined && entry.style < styleCount && { s: gridStyleId(entry.style, styleCount)! })
    };
    if (entry.size !== undefined) rowHeights[row] = entry.size;
    if (entry.autoHeight) automaticRows.add(row);
    if (entry.hidden) hiddenRows.add(row);
    lastRow = Math.max(lastRow, row);
  }
  let lastDeclaredColumn = -1;
  for (const { first, last, size, hidden, style } of appearance?.columns ?? []) {
    const w = size === undefined ? undefined : gridColumnWidth(size, digitWidth);
    const s = gridStyleId(style, styleCount);
    // An overlapping default run clears earlier source flags without materializing the blank tail of a sheet.
    if ((w === defaultColumnWidth || w === undefined) && !hidden && s === undefined) {
      for (let column = first; column <= Math.min(last, lastDeclaredColumn); column++) {
        hiddenColumns.delete(column);
        delete columnData[column];
        delete columnWidths[column];
      }
      continue;
    }
    lastDeclaredColumn = Math.max(lastDeclaredColumn, last);
    for (let column = first; column <= last; column++) {
      columnData[column] = { ...(w !== undefined && { w }), ...(s !== undefined && { s }), ...(hidden && { hd: BooleanNumber.TRUE }) };
      if (hidden) hiddenColumns.add(column);
      else hiddenColumns.delete(column);
      if (w !== undefined) columnWidths[column] = w;
      else delete columnWidths[column];
    }
    lastColumn = Math.max(lastColumn, last);
  }
  for (const { first, last, size, hidden } of dimensions?.rows ?? []) {
    for (let row = first; row <= last; row++) {
      rowData[row] = { ...rowData[row],
        ...(size !== undefined && { h: size * 4 / 3, ia: BooleanNumber.FALSE }),
        ...(hidden !== undefined && { hd: hidden ? BooleanNumber.TRUE : BooleanNumber.FALSE }) };
    }
    lastRow = Math.max(lastRow, last);
  }
  for (const { first, last, size, hidden } of dimensions?.columns ?? []) {
    const w = size === undefined ? undefined : gridColumnWidth(size, digitWidth);
    for (let column = first; column <= last; column++) {
      columnData[column] = { ...columnData[column], ...(w !== undefined && { w }),
        ...(hidden !== undefined && { hd: hidden ? BooleanNumber.TRUE : BooleanNumber.FALSE }) };
    }
    lastColumn = Math.max(lastColumn, last);
  }
  const outline = dimensions?.outline;
  // Folded detail positions are hidden after manual overrides and independently of filter state.
  for (const { first, last } of workbookOutlineHidden(outline?.row)) {
    for (let row = first; row <= last; row++) rowData[row] = { ...rowData[row], hd: BooleanNumber.TRUE };
  }
  for (const { first, last } of workbookOutlineHidden(outline?.column)) {
    for (let column = first; column <= last; column++) columnData[column] = { ...columnData[column], hd: BooleanNumber.TRUE };
  }
  lastRow = Math.max(lastRow, outline?.row?.levels.at(-1)?.last ?? -1);
  lastColumn = Math.max(lastColumn, outline?.column?.levels.at(-1)?.last ?? -1);
  for (const [rowIndex, styles] of Object.entries(appearance?.cellStyles ?? {})) {
    const row = Number(rowIndex);
    for (const [columnIndex, style] of Object.entries(styles)) {
      const s = gridStyleId(style, styleCount);
      if (s === undefined) continue;
      const column = Number(columnIndex);
      const styled = (cellData[row] ??= {});
      styled[column] = { ...styled[column], s };
      lastRow = Math.max(lastRow, row);
      lastColumn = Math.max(lastColumn, column);
    }
  }
  const mergeData = merges.map(({ startRow, startColumn, endRow, endColumn }) => {
    lastRow = Math.max(lastRow, endRow);
    lastColumn = Math.max(lastColumn, endColumn);
    return { startRow, startColumn, endRow, endColumn };
  });
  for (const { anchor } of drawings) {
    lastRow = Math.max(lastRow, anchor.to.row);
    lastColumn = Math.max(lastColumn, anchor.to.column);
  }
  // A rule can own visible formatting for otherwise empty cells beyond the used data.
  for (const rule of appearance?.conditionalPreviews ?? []) {
    for (const { endRow, endColumn } of rule.kind === "format" ? rule.format.ranges : rule.ranges) {
      lastRow = Math.max(lastRow, endRow);
      lastColumn = Math.max(lastColumn, endColumn);
    }
  }
  for (const { range } of appearance?.tables ?? []) {
    lastRow = Math.max(lastRow, range.endRow);
    lastColumn = Math.max(lastColumn, range.endColumn);
  }
  return {
    base: { rowHeights, automaticRows, columnWidths, hiddenRows, hiddenColumns },
    settings: {
      rowCount: Math.min(workbookRows, Math.max(1000, lastRow + 100)),
      columnCount: Math.min(workbookColumns, Math.max(80, lastColumn + 20)),
      defaultColumnWidth, defaultRowHeight, rowData, columnData, mergeData
    }
  };
}
