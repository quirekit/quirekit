import type { ICellData } from "@univerjs/core";
import { workbookColumns, type WorkbookAddress, type WorkbookFormulaSpill } from "@quirekit/workbook";
import { toGridArrayValue } from "../values";

/** @param entries - A settled workbook's array outcomes.
 * @returns Derived cell values in sparse worksheet order, with the authored sources omitted. */
function indexArrayCells(entries: readonly WorkbookFormulaSpill[]) {
  const sheets = new Map<string, Map<number, ReturnType<typeof toGridArrayValue>>>();
  for (const { range, values } of entries) {
    if (!values.length) continue;
    const cells = sheets.get(range.sheetId) ?? new Map<number, ReturnType<typeof toGridArrayValue>>();
    sheets.set(range.sheetId, cells);
    let offset = 0;
    for (let row = range.startRow; row <= range.endRow; row++) {
      for (let column = range.startColumn; column <= range.endColumn; column++) {
        if (row === range.startRow && column === range.startColumn) continue;
        cells.set(row * workbookColumns + column, toGridArrayValue(values[offset++]!));
      }
    }
  }
  return sheets;
}

/** @param source - Current workbook's immutable arrays. @returns Initial values and incremental grid patches. */
export function createGridArrayProjection(source: () => readonly WorkbookFormulaSpill[]) {
  let entries = source();
  let placed = indexArrayCells(entries);
  return {
    /** @param sheetId - Worksheet being mounted. @returns Its displayed children with zero-based coordinates. */
    *cells(sheetId: string) {
      for (const [key, data] of placed.get(sheetId) ?? []) {
        yield { row: Math.floor(key / workbookColumns), column: key % workbookColumns, data };
      }
    },
    /** @param write - Sparse visual mutation. @param hasInput - Whether a retired output now has an authored cell. */
    apply(write: (address: WorkbookAddress, data: ICellData) => void, hasInput: (address: WorkbookAddress) => boolean): void {
      const current = source();
      if (entries === current || !entries.length && !current.length) return;
      const next = indexArrayCells(current);
      // Update only the derived coordinates affected by the calculation. The Canvas and cell styles stay mounted.
      for (const sheetId of new Set([...placed.keys(), ...next.keys()])) {
        const previous = placed.get(sheetId);
        const cells = next.get(sheetId);
        for (const [key, data] of cells ?? []) {
          const old = previous?.get(key);
          if (data.v !== old?.v || data.t !== old?.t) {
            write({ sheetId, row: Math.floor(key / workbookColumns), column: key % workbookColumns }, data);
          }
        }
        for (const key of previous?.keys() ?? []) {
          if (cells?.has(key)) continue;
          const address = { sheetId, row: Math.floor(key / workbookColumns), column: key % workbookColumns };
          if (!hasInput(address)) write(address, toGridArrayValue({ status: "unavailable" }));
        }
      }
      entries = current;
      placed = next;
    }
  };
}
