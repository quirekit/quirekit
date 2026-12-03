import { BooleanNumber, WrapStrategy, type ICellData, type Nullable } from "@univerjs/core";
import { workbookDimensionMaximum, type WorkbookDimensionAxis } from "@quirekit/workbook";
import type { SpreadsheetSkeleton } from "@univerjs/preset-sheets-core";

const measureSliceMs = 6;

/** @param cell - Sparse native grid payload. @returns Whether the cell has text or a displayed value to measure. */
function hasContent(cell: Nullable<ICellData>): boolean {
  return !!cell?.p || cell?.v != null && cell.v !== "";
}

/** @param skeleton - Active worksheet layout at its final committed widths.
 * @param row - Row that may resize. @param columns - Width dependencies, if only column widths changed.
 * @returns Automatic row height in unscaled CSS pixels, when this row needs a measurement. */
export function measureGridAutoRowHeight(skeleton: SpreadsheetSkeleton, row: number, columns?: ReadonlySet<number>): number | undefined {
  const { worksheet } = skeleton;
  const original = worksheet.getRowManager().getRow(row);
  if (original?.ia === BooleanNumber.FALSE || !worksheet.getRowVisible(row)) return;
  const entries = Object.entries(worksheet.getCellMatrix().getRow(row) ?? {});
  if (columns && !entries.some(([index, raw]) => columns.has(Number(index)) && hasContent(raw))) return;
  const baseline = original?.h ?? worksheet.getConfig().defaultRowHeight;
  let height = baseline;
  for (const [index, raw] of entries) {
    const column = Number(index);
    if (!hasContent(raw)) continue;
    const style = worksheet.getComposedCellStyleByCellData(row, column, raw);
    if (!raw.p && style.tb !== WrapStrategy.WRAP || !worksheet.getColVisible(column)) continue;
    const merge = worksheet.getCellInfoInMergeData(row, column);
    if (merge.isMerged || merge.isMergedMainCell) continue;
    const measured = skeleton.calculateAutoHeightForCell(row, column);
    if (measured !== undefined && Number.isFinite(measured)) height = Math.max(height, Math.ceil(measured));
  }
  return Math.min(height, workbookDimensionMaximum.row * 4 / 3);
}

/**
 * Measures sparse authored content with the current renderer's text layout, including cells outside the viewport.
 * @param skeleton - Renderer's worksheet geometry and font measurement.
 * @param axis - Heading type. @param positions - Requested row or column indexes.
 * @param owner - Browser window for yielding long work.
 * @param current - Whether this measurement still owns the displayed workbook revision.
 * @returns Measurements in unscaled worksheet CSS pixels, or undefined if superseded.
 */
export async function measureGridDimensions(
  skeleton: SpreadsheetSkeleton, axis: WorkbookDimensionAxis, positions: ReadonlySet<number>, owner: Window, current: () => boolean
): Promise<ReadonlyMap<number, number> | undefined> {
  const { worksheet } = skeleton;
  const matrix = worksheet.getCellMatrix();
  const byRow = axis === "row";
  const rows = byRow ? positions : Object.keys(matrix.getMatrix());
  const heightsOrWidths = new Map<number, number>();
  const minimum = byRow ? worksheet.getConfig().defaultRowHeight : 2;
  let deadline = owner.performance.now() + measureSliceMs;

  /** @returns Whether the same revision still owns the live renderer after yielding. */
  async function resume(): Promise<boolean> {
    await new Promise<void>(resolve => { owner.setTimeout(resolve, 0); });
    deadline = owner.performance.now() + measureSliceMs;
    return current();
  }

  for (const rawRow of rows) {
    if (owner.performance.now() >= deadline && !await resume()) return undefined;
    const row = Number(rawRow);
    if (!worksheet.getRowVisible(row)) continue;
    const entries = matrix.getRow(row);
    if (!entries) continue;
    // A single-column request only visits its own content in each populated row.
    const columns = !byRow && positions.size === 1 ? positions : Object.keys(entries);
    for (const rawColumn of columns) {
      if (owner.performance.now() >= deadline && !await resume()) return undefined;
      const column = Number(rawColumn);
      if (!byRow && !positions.has(column) || !worksheet.getColVisible(column)) continue;
      const input = entries[column];
      if (!hasContent(input)) continue;
      const merge = worksheet.getCellInfoInMergeData(row, column);
      if (merge.isMerged || merge.isMergedMainCell) continue;
      const cell = worksheet.getCell(row, column);
      if (!cell) continue;
      // The pinned renderer's cell measurement uses displayed numeric formats and rich text layout.
      const pixels = byRow ? skeleton.calculateAutoHeightForCell(row, column)
        : skeleton._getMeasuredWidthByCell(cell, row, column, worksheet.getColumnWidth(column))
          + (cell.fontRenderExtension?.leftOffset ?? 0) + (cell.fontRenderExtension?.rightOffset ?? 0);
      if (pixels === undefined || !Number.isFinite(pixels) || pixels <= 0) continue;
      const index = byRow ? row : column;
      heightsOrWidths.set(index, Math.max(heightsOrWidths.get(index) ?? minimum, Math.ceil(pixels)));
    }
  }
  return heightsOrWidths;
}
