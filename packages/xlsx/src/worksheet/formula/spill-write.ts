import { mapWorkbookPosition, workbookColumns, type WorkbookAddress, type WorkbookCell, type WorkbookFormulaSpill,
  type WorkbookPositionEdit, type WorkbookSheet } from "@quirekit/workbook";

/** @param changes - Sparse native cell patches. @param sheet - Committed authored cells.
 * @param before - Source file arrays. @param after - Current arrays. @param moves - Source-to-current coordinate mappings. */
export function includeXlsxSpillOutputs(changes: Map<number, Map<number, WorkbookCell | null>>, sheet: WorkbookSheet,
  before: readonly WorkbookFormulaSpill[], after: readonly WorkbookFormulaSpill[], moves: readonly WorkbookPositionEdit[]): void {
  if (!before.length && !after.length) return;
  const authored = new Set(sheet.cells.map(({ row, column }) => row * workbookColumns + column));
  /** @param entries - Output rectangles. @param positions - Mapping for previously stored rows or columns. */
  function include(entries: readonly WorkbookFormulaSpill[], positions: readonly WorkbookPositionEdit[]): void {
    for (const { range } of entries) {
      for (let row = range.startRow; row <= range.endRow; row++) {
        for (let column = range.startColumn; column <= range.endColumn; column++) {
          if (row === range.startRow && column === range.startColumn) continue;
          let point: WorkbookAddress | null = { sheetId: sheet.id, row, column };
          for (const move of positions) {
            if (!point) break;
            point = mapWorkbookPosition(point, move);
          }
          if (!point || authored.has(point.row * workbookColumns + point.column)) continue;
          const target = changes.get(point.row) ?? new Map<number, WorkbookCell | null>();
          if (!target.has(point.column)) target.set(point.column, null);
          changes.set(point.row, target);
        }
      }
    }
  }
  // Retired output cells are visited as well, so existing XML nodes drop their old cached payloads.
  include(before, moves);
  include(after, []);
}
