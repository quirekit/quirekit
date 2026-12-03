import { workbookColumns, type WorkbookAddress, type WorkbookCell, type WorkbookFormulaCell } from "@quirekit/workbook";

/** @returns Sparse lookup for imported results that the local calculator must preserve. */
export function createUniverExternalFormulaResults() {
  const sheets = new Map<string, Map<number, NonNullable<WorkbookFormulaCell["externalResult"]>>>();

  /** @param sheetId - Stable sheet ID. @param row - Zero-based row. @param column - Zero-based column.
   * @returns The saved result when this position belongs to an external producer. */
  function read(sheetId: string, row: number, column: number) {
    return sheets.get(sheetId)?.get(row * workbookColumns + column);
  }

  return {
    /** @returns Whether any cell has a stored producer value. */
    get empty() { return sheets.size === 0; },
    /** @param address - Native input position. @param input - Authored expression, other input, or deletion.
     * @returns The stored scalar that should accompany this input. */
    set({ sheetId, row, column }: WorkbookAddress, input: WorkbookCell | null) {
      const key = row * workbookColumns + column;
      const cells = sheets.get(sheetId);
      const result = input?.kind === "formula" ? input.externalResult : undefined;
      if (result) {
        if (cells) cells.set(key, result);
        else sheets.set(sheetId, new Map([[key, result]]));
      } else if (cells) {
        cells.delete(key);
        if (cells.size === 0) sheets.delete(sheetId);
      }
      return result;
    },
    /** @param sheetId - Stable sheet ID. @param row - Zero-based row. @param column - Zero-based column.
     * @returns Whether the local solver should exclude this position. */
    has(sheetId: string, row: number, column: number) { return read(sheetId, row, column) !== undefined; },
    read
  };
}
