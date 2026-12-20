import { CellValueType, type ICellData } from "@univerjs/core";
import { sameWorkbookCachedFormulaResult, workbookColumns, workbookSavedFormulaRanges, workbookSavedFormulaSource,
  type WorkbookAddress, type WorkbookCell, type WorkbookCellChange, type WorkbookFormulaCell, type WorkbookRange,
  type WorkbookWorksheetIdentity } from "@quirekit/workbook";
import { toUniverResultData } from "./result-cache";

/** @param directory - Sheet identities for resolving imported formulas, omitted in manual mode.
 * @returns Sparse lookup for imported results that the local calculator must preserve. */
export function createUniverExternalFormulaResults(directory: readonly WorkbookWorksheetIdentity[] | undefined) {
  const sheets = new Map<string, Map<number, NonNullable<WorkbookFormulaCell["externalResult"]>>>();
  const imported = new Map<string, { address: WorkbookAddress; formula: string; ranges: WorkbookRange[];
    saved: NonNullable<WorkbookFormulaCell["savedCalculation"]>; matches?: boolean }>();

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
    set(address: WorkbookAddress, input: WorkbookCell | null) {
      const { sheetId, row, column } = address;
      const key = row * workbookColumns + column;
      const cells = sheets.get(sheetId);
      let result = input?.kind === "formula" ? input.externalResult : undefined;
      if (cells?.has(key)) imported.delete(sheetId + ":" + key);
      if (directory && input?.kind === "formula" && input.savedCalculation) {
        const ranges = workbookSavedFormulaRanges(input.formula, sheetId, directory);
        if (ranges) {
          imported.set(sheetId + ":" + key, { address, formula: input.formula, ranges, saved: input.savedCalculation });
          result = input.savedCalculation.result;
        }
      }
      if (result) {
        if (cells) cells.set(key, result);
        else sheets.set(sheetId, new Map([[key, result]]));
      } else if (cells) {
        cells.delete(key);
        if (cells.size === 0) sheets.delete(sheetId);
      }
      return result;
    },
    /** Verify imported results before the solver sees any value in the new revision.
     * @param cell - Reads the projected literals, including all edits in the current batch.
     * @param write - Installs only changed producer states without issuing a user edit.
     * @param changes - Optional incremental delta. Unrelated edits can skip the operand scan. */
    reconcile(cell: (sheetId: string, row: number, column: number) => ICellData | null | undefined,
      write: (address: WorkbookAddress, value: ICellData) => void, changes?: readonly WorkbookCellChange[]) {
      for (const entry of imported.values()) {
        const { address, formula, ranges, saved } = entry;
        const { sheetId, row, column } = address;
        if (changes && changes.length < 32 && !changes.some(({ address: pos }) => pos.sheetId === sheetId && pos.row === row && pos.column === column
          || ranges.some(range => pos.sheetId === range.sheetId && pos.row >= range.startRow && pos.row <= range.endRow
            && pos.column >= range.startColumn && pos.column <= range.endColumn))) continue;
        const source = workbookSavedFormulaSource(formula, ranges, (id, r, c) => {
          const input = cell(id, r, c);
          if (!input || input.f || input.si) return;
          if (input.t === CellValueType.NUMBER && typeof input.v === "number") return input.v;
          if (input.t === CellValueType.FORCE_STRING && typeof input.v === "string") return input.v;
        });
        const previous = read(sheetId, row, column);
        // A saved #N/A and an invalidated result have the same value. The comparison
        // must change on edits and undo even when no calculation cell needs rewriting.
        entry.matches = source === saved.source;
        const result = entry.matches ? saved.result : { status: "error", code: "#N/A" } as const;
        if (previous && sameWorkbookCachedFormulaResult(previous, result)) continue;
        sheets.get(sheetId)!.set(row * workbookColumns + column, result);
        write(address, { f: formula, si: null, ...toUniverResultData(result) });
      }
    },
    /** @param address - Imported formula location. @returns The already calculated operand comparison. */
    savedInputsMatch(address: WorkbookAddress) {
      return imported.get(address.sheetId + ":" + (address.row * workbookColumns + address.column))?.matches;
    },
    /** @param sheetId - Stable sheet ID. @param row - Zero-based row. @param column - Zero-based column.
     * @returns Whether the local solver should exclude this position. */
    has(sheetId: string, row: number, column: number) { return read(sheetId, row, column) !== undefined; },
    read
  };
}
