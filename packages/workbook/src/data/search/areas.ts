import { WorkbookError } from "../../model/error";
import { indexWorkbookRanges } from "../../model/range-index";
import { parseWorkbookRange, validateWorkbookRange, workbookColumns, workbookRangeContains, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookCell, WorkbookRange, WorkbookStoredCell } from "../../model/types";

/** @param ranges - Possibly overlapping areas in user-selected sheet order.
 * @returns A single sparse scan per sheet and a membership check for every candidate position. */
export function workbookSearchAreas(ranges: readonly WorkbookRange[]) {
  if (ranges.length > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "Too many search areas.");
  const sheets = new Map<string, WorkbookRange[]>();
  for (const range of ranges) {
    validateWorkbookRange(range);
    const areas = sheets.get(range.sheetId);
    if (areas) areas.push(range);
    else sheets.set(range.sheetId, [range]);
  }
  return [...sheets].map(([sheetId, areas]) => {
    // The enclosing rectangle only bounds iteration. Each hole must be rejected before matching or formatting.
    const range = areas.reduce((a, b) => ({ sheetId, startRow: Math.min(a.startRow, b.startRow), endRow: Math.max(a.endRow, b.endRow),
      startColumn: Math.min(a.startColumn, b.startColumn), endColumn: Math.max(a.endColumn, b.endColumn) }));
    const scan = areas.length > 1
      ? indexWorkbookRanges(areas.sort((a, b) => a.startRow - b.startRow || a.startColumn - b.startColumn), area => area)
      : undefined;
    /** @param row - Row within the scan. @param column - Column within the scan. @returns Membership in at least one area. */
    function includes(row: number, column: number): boolean {
      const cell = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
      return scan ? scan(cell, () => true) : workbookRangeContains(range, cell);
    }
    return { range, includes };
  });
}

/** @param target - Authorized command boundary. @param addresses - Exact original cells approved for the operation.
 * @param read - Draft input, including previous commands. @param chargeBlank - Charge empty points to the shared search budget.
 * @returns Only authored inputs at the requested positions. */
export function* exactReplacementInputs(target: WorkbookRange, addresses: readonly string[],
  read: (address: WorkbookAddress) => WorkbookCell | null, chargeBlank: () => void): IterableIterator<WorkbookStoredCell> {
  const seen = new Set<number>();
  for (const address of addresses) {
    const point = parseWorkbookRange(target.sheetId, address);
    const { sheetId, startRow: row, startColumn: column } = point;
    const id = row * workbookColumns + column;
    if (address.includes(":") || !workbookRangeContains(target, point) || seen.has(id)) {
      throw new WorkbookError("invalid-input", "Choose distinct single cells inside the replacement target.");
    }
    seen.add(id);
    const input = read({ sheetId, row, column });
    if (input) yield { row, column, input };
    else chargeBlank();
  }
}
