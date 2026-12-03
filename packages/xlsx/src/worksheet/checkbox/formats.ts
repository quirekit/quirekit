import { indexWorkbookCheckboxes, sourceWorkbookStyleId, workbookRangeSize, type WorkbookAppearance, type WorkbookCell,
  type WorkbookCellFormat, type WorkbookRange, type WorkbookSheet } from "@quirekit/workbook";
import type { XlsxWriteOptions } from "../../types";

/** @param sheet - Final worksheet state. @param appearance - Original styles mapped to final coordinates.
 * @param native - Styles originally carrying the native control. @param add - Registers derived styles.
 * @param result - Optional formula results from the saved revision.
 * @returns Exact changed styles and coverage that cannot be expressed with existing cells alone. */
export function xlsxCheckboxFormatting(
  sheet: WorkbookSheet, appearance: WorkbookAppearance | undefined, native: ReadonlySet<number> | undefined,
  add: (basis: number, patch: WorkbookCellFormat, checkbox?: boolean) => number, result?: XlsxWriteOptions["result"]
) {
  const formats = new Map<number, Map<number, number>>();
  const overrides = new Map(sheet.formats?.map(({ row, column, format }) => [`${row}:${column}`, format] as const));
  const ranges = sheet.checkboxes ?? [];
  const scan = indexWorkbookCheckboxes(ranges);
  const seen = new Set<string>();
  const counts = new Map<WorkbookRange, number>();
  /**
   * @param row - Stored position. @param column - Stored position. @param input - Stored value or formula.
   * Assigns a native XF to Boolean values while preserving the cell's other formatting.
   */
  function visit(row: number, column: number, input?: WorkbookCell): void {
    const key = `${row}:${column}` as const;
    if (seen.has(key)) return;
    seen.add(key);
    const address = { sheetId: sheet.id, row, column };
    const cell = { sheetId: sheet.id, startRow: row, endRow: row, startColumn: column, endColumn: column };
    const basis = sourceWorkbookStyleId(appearance, address);
    const previous = native?.has(basis) ?? false;
    const enabled = scan(cell, range => {
      const calculated = input?.kind === "formula" ? result?.(address) : undefined;
      const compatible = input?.kind === "value" ? typeof input.value === "boolean"
        : calculated ? calculated.status === "value" && typeof calculated.value === "boolean" : previous;
      if (compatible) counts.set(range, (counts.get(range) ?? 0) + 1);
      return compatible;
    });
    const patch = overrides.get(key);
    if (!patch && previous === enabled) return;
    const styles = formats.get(row) ?? new Map<number, number>();
    styles.set(column, add(basis, patch ?? {}, previous === enabled ? undefined : enabled));
    formats.set(row, styles);
  }
  // Do not walk unstored cells, even if their rule covers the entire worksheet.
  if (ranges.length || native?.size) {
    for (const { row, column, input } of sheet.cells) visit(row, column, input);
    for (const [row, cells] of Object.entries(appearance?.sheets.get(sheet.id)?.cellStyles ?? {})) {
      for (const column of Object.keys(cells)) visit(Number(row), Number(column));
    }
  }
  for (const { row, column } of sheet.formats ?? []) visit(row, column);
  return { formats, sparse: ranges.filter(range => (counts.get(range) ?? 0) < workbookRangeSize(range)) };
}
