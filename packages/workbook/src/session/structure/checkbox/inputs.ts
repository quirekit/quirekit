import type { WorkbookCommandContext } from "../../../commands/types";
import { workbookColumns, workbookRows } from "../../../model/range";
import type { WorkbookRange, WorkbookStoredCell } from "../../../model/types";
import { indexWorkbookCheckboxes } from "../../../presentation/checkbox/ranges";

/** @param target - Target columns and their first rule row. @param read - Sparse inputs at the current draft position.
 * @returns The part of the target through the last authored data row, if any. */
export function workbookCheckboxUsedRows(target: WorkbookRange, read: (range: WorkbookRange) => Iterable<WorkbookStoredCell>): WorkbookRange | undefined {
  const { sheetId, startRow, endRow } = target;
  let last = startRow - 1;
  for (const { row } of read({ sheetId, startRow, endRow: workbookRows - 1, startColumn: 0, endColumn: workbookColumns - 1 })) {
    if (row >= endRow) return target;
    last = Math.max(last, row);
  }
  return last >= startRow ? { ...target, endRow: last } : undefined;
}

/** @param target - Authorized, cell-count-bounded target. @param ranges - Checkbox areas after preceding edits.
 * @param inputs - Checked command reads and writes. @param writable - Whether the cell is eligible for this operation.
 * @param initialize - Whether to fill only blank positions with FALSE instead of toggling the range.
 * @param includeBlank - Whether the operation may write into blank cells. */
export function writeWorkbookCheckboxInputs(
  target: WorkbookRange, ranges: readonly WorkbookRange[], inputs: Pick<WorkbookCommandContext, "get" | "set">,
  writable: (point: WorkbookRange) => boolean, initialize: boolean, includeBlank: boolean
): void {
  const scan = indexWorkbookCheckboxes(ranges);
  const cells: Array<readonly [number, number]> = [];
  let checked = true;
  for (let row = target.startRow; row <= target.endRow; row++) {
    for (let column = target.startColumn; column <= target.endColumn; column++) {
      const point = { sheetId: target.sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
      if ((!initialize && !scan(point, () => true)) || !writable(point)) continue;
      const input = inputs.get(row, column);
      if (input === null && !includeBlank) continue;
      if (input !== null && (initialize || input.kind !== "value" || typeof input.value !== "boolean")) continue;
      checked &&= input?.kind === "value" && input.value === true;
      cells.push([row, column]);
    }
  }
  const value = !initialize && !checked;
  for (const [row, column] of cells) inputs.set(row, column, { kind: "value", value });
}
