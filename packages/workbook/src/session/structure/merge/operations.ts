import { copyWorkbookCell, workbookCellTextLimit } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookAddress, WorkbookCell, WorkbookCellResult, WorkbookRange } from "../../../model/types";
import type { WorkbookMergeAction } from "../../../presentation/merge/types";
import { patchWorkbookCellFormat } from "../../../presentation/format";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";

/** @param range - Merged rectangle. @returns Its primary cell. */
function anchor({ sheetId, startRow: row, startColumn: column }: WorkbookRange): WorkbookAddress { return { sheetId, row, column }; }

/** @param range - Selected bounded rectangle. @returns Covered cells in row order, excluding the anchor. */
function* coveredCells({ sheetId, startRow, endRow, startColumn, endColumn }: WorkbookRange): Iterable<WorkbookAddress> {
  for (let row = startRow; row <= endRow; row++) {
    for (let column = startColumn + Number(row === startRow); column <= endColumn; column++) yield { sheetId, row, column };
  }
}

/** @param target - User selection. @param mode - Authored partition. @param read - Current draft values.
 * @returns Candidate rectangles in worksheet coordinates. */
export function mergeRectangles(target: WorkbookRange, mode: Extract<WorkbookMergeAction, { kind: "merge" }>["mode"],
  read: (address: WorkbookAddress) => WorkbookCellResult): WorkbookRange[] {
  const { sheetId, startRow, endRow, startColumn, endColumn } = target;
  if (mode === "rows") {
    if (startColumn === endColumn) throw new WorkbookError("invalid-input", "Select multiple columns for a merge across rows.");
    return Array.from({ length: endRow - startRow + 1 }, (_, index) => ({ ...target, startRow: startRow + index, endRow: startRow + index }));
  }
  if (mode === "equal") {
    const groups = [];
    for (let column = startColumn; column <= endColumn; column++) {
      let first = startRow, previous: WorkbookCellResult | undefined;
      for (let row = startRow; row <= endRow + 1; row++) {
        const current = row <= endRow ? read({ sheetId, row, column }) : undefined;
        if (current?.status === "value" && previous?.status === "value" && current.value !== null && current.value !== ""
          && current.value === previous.value) continue;
        if (row - first > 1) groups.push({ sheetId, startRow: first, endRow: row - 1, startColumn: column, endColumn: column });
        first = row;
        previous = current;
      }
    }
    return groups;
  }
  if (workbookRangeSize(target) < 2) throw new WorkbookError("invalid-input", "Select multiple cells to merge.");
  return [target];
}

/** @param range - New merged rectangle. @param action - Confirmed contents and format policy. @param overlay - Staged inputs.
 * @param read - Current typed results for joined contents. @returns Whether any input changed. */
export function mergeInputs(range: WorkbookRange, action: Extract<WorkbookMergeAction, { kind: "merge" }>,
  overlay: ReturnType<typeof createWorkbookOverlay>, read: (address: WorkbookAddress) => WorkbookCellResult): boolean {
  const primary = overlay.get(anchor(range));
  const covered = [];
  for (const address of coveredCells(range)) {
    const cell = overlay.get(address);
    if (cell.input || cell.hyperlink) covered.push(cell);
  }
  if (covered.length && !action.clearCovered) {
    throw new WorkbookError("invalid-input", "Merging clears non-anchor inputs. Confirm the covered cells before applying this merge.");
  }
  let input = primary.input;
  if (covered.length && action.mode === "join") {
    const values: string[] = [];
    let length = 0;
    for (const { address } of [primary, ...covered]) {
      const result = read(address);
      const value = result.status === "value" && result.value !== null ? String(result.value) : result.status === "error" ? result.code : "";
      if (!value) continue;
      length += value.length + Number(values.length > 0);
      if (length > workbookCellTextLimit) throw new WorkbookError("invalid-input", `Joined content exceeds ${workbookCellTextLimit} characters.`);
      values.push(value);
    }
    input = values.length ? copyWorkbookCell({ kind: "value", value: values.join("\n") }) : null;
  }
  if (action.center || input !== primary.input || (action.mode === "join" && covered.length)) {
    const format = patchWorkbookCellFormat(primary.format, {
      ...(action.center && { horizontal: "center", indent: 0 }), ...(action.mode === "join" && covered.length && { wrap: true })
    });
    overlay.set({ ...primary, input, format });
  }
  for (const cell of covered) overlay.set({ ...cell, input: null, hyperlink: null });
  return covered.length > 0;
}

/** @param ranges - Complete rectangles to split. @param overlay - Staged inputs. @param translate - Relative formula translation.
 * @returns Whether filling the split cells wrote any input. */
export function fillSplitCells(ranges: readonly WorkbookRange[], overlay: ReturnType<typeof createWorkbookOverlay>,
  translate: WorkbookDraftSource["translate"]): boolean {
  if (ranges.reduce((count, range) => count + workbookRangeSize(range) - 1, 0) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "Select a smaller set of merges to split and fill in one edit.");
  }
  let wrote = false;
  for (const range of ranges) {
    const { input } = overlay.get(anchor(range));
    if (!input) continue;
    for (const address of coveredCells(range)) {
      const next: WorkbookCell = input.kind === "formula" ? copyWorkbookCell({ kind: "formula", formula: translate(input.formula,
        address.row - range.startRow, address.column - range.startColumn) }) : input;
      overlay.set({ ...overlay.get(address), input: next });
      wrote = true;
    }
  }
  return wrote;
}
