import { isWorkbookSavedFormulaResult, workbookColumns, workbookSavedFormulaRanges, workbookSavedFormulaSource, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookCachedFormulaResult, type WorkbookStoredCell, type WorkbookWorksheetIdentity } from "@quirekit/workbook";

/** Collect source literals without materializing a second copy of the workbook.
 * @param directory - Complete source directory for resolving forward worksheet references.
 * @returns A bounded collector that attaches cache evidence before the original inputs are sealed. */
export function createXlsxFormulaResultReader(directory: readonly WorkbookWorksheetIdentity[]) {
  const wanted = new Map<string, Map<number, number | string | undefined>>();
  const sources = new Map<string, WorkbookStoredCell[]>();
  const attach: (() => void)[] = [];
  let remaining = workbookTransactionCellLimit;

  /** @param sheetId - Resolved source worksheet. @param row - Source row. @param column - Source column.
   * @returns Source literal, never a cached calculation. */
  function read(sheetId: string, row: number, column: number): number | string | undefined {
    return wanted.get(sheetId)?.get(row * workbookColumns + column);
  }

  return {
    /** @param sheetId - Worksheet being read. @param cells - Private, not yet frozen source rows.
     * @param candidates - Saved formula results by position in the sparse input stream. */
    collect(sheetId: string, cells: WorkbookStoredCell[], candidates: ReadonlyMap<number, WorkbookCachedFormulaResult>) {
      sources.set(sheetId, cells);
      for (const [index, result] of candidates) {
        if (!remaining) break;
        const cell = cells[index]!;
        const input = cell.input;
        if (input.kind !== "formula" || input.externalResult || !isWorkbookSavedFormulaResult(input.formula, result)) continue;
        const ranges = workbookSavedFormulaRanges(input.formula, sheetId, directory);
        if (!ranges) continue;
        const size = ranges.reduce((count, range) => count + workbookRangeSize(range), 0);
        if (size > remaining) continue;
        remaining -= Math.max(1, size);
        for (const range of ranges) {
          const positions = wanted.get(range.sheetId) ?? new Map<number, number | string | undefined>();
          wanted.set(range.sheetId, positions);
          for (let row = range.startRow; row <= range.endRow; row++) {
            for (let column = range.startColumn; column <= range.endColumn; column++) positions.set(row * workbookColumns + column, undefined);
          }
        }
        attach.push(() => {
          const source = workbookSavedFormulaSource(input.formula, ranges, read);
          if (source) cells[index] = { ...cell, input: { ...input, savedCalculation: { result, source } } };
        });
      }
    },
    /** Resolve literals after every sheet has been read, including later sheets in the source order. */
    finish() {
      for (const [sheetId, positions] of wanted) {
        for (const { row, column, input } of sources.get(sheetId)!) {
          const key = row * workbookColumns + column;
          if (positions.has(key)) positions.set(key, input.kind === "value" && typeof input.value !== "boolean" ? input.value : undefined);
        }
      }
      for (const install of attach) install();
    }
  };
}
