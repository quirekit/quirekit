import { captureWorkbookFormulaResults, retainWorkbookFormulaResults } from "../../formula/results/cache";
import { indexWorkbookFormulaSpills, workbookSpillAnchor, workbookSpillOffset } from "../../formula/results/spill";
import type { WorkbookFormulaSpill } from "../../formula/results/types";
import { sameWorkbookInputValue } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCellChange, WorkbookCellResult, WorkbookRange, WorkbookSnapshot } from "../../model/types";
import { mapWorkbookPosition } from "../../structure/positions";
import type { WorkbookPositionEdit } from "../../structure/types";
import { draftCellKey } from "../overlay";
import type { WorkbookDraft } from "../types";

/** @param source - Authored checkpoint. @param read - Computed cells. @param spills - Active output rectangles.
 * @returns An exact calculation cache for a revision creating, updating or retiring dynamic arrays. */
export function retainWorkbookSpillCalculation(source: WorkbookSnapshot,
  read: (address: WorkbookAddress) => WorkbookCellResult, spills: readonly WorkbookFormulaSpill[]) {
  return retainWorkbookFormulaResults({ ...source, formulaResults: captureWorkbookFormulaResults(source, read, spills) })!;
}

/** @param entries - Authoritative array outputs. @param merged - Intersection query for the current merge layout. */
export function assertWorkbookSpillLayout(entries: readonly WorkbookFormulaSpill[], merged: (range: WorkbookRange) => boolean): void {
  for (const { range, values } of entries) {
    if (values.length && merged(range)) {
      throw new WorkbookError("command-unavailable", "Unmerge the cells in this dynamic array's output range and try again.");
    }
  }
}

/** @param range - Previously published rectangle. @param positions - Ordered workbook coordinate mappings.
 * @returns Its moved rectangle, or null when the whole output was removed. */
export function moveWorkbookSpillRange(range: WorkbookRange, positions: readonly WorkbookPositionEdit[]): WorkbookRange | null {
  const edits = positions.filter(edit => edit.sheetId === range.sheetId);
  if (!edits.length) return range;
  /** @param address - Cell in the previous result. @returns Surviving location after all positional edits. */
  function move(address: WorkbookAddress): WorkbookAddress | null {
    let current: WorkbookAddress | null = address;
    for (const edit of edits) {
      if (!current) break;
      current = mapWorkbookPosition(current, edit);
    }
    return current;
  }
  const anchor = move(workbookSpillAnchor(range));
  const rows = (anchor?.row ?? 0) - range.startRow;
  const columns = (anchor?.column ?? 0) - range.startColumn;
  for (let row = range.startRow; row <= range.endRow; row++) {
    for (let column = range.startColumn; column <= range.endColumn; column++) {
      const cell = move({ sheetId: range.sheetId, row, column });
      if (!anchor && !cell || anchor && cell && cell.row === row + rows && cell.column === column + columns) continue;
      throw new WorkbookError("command-unavailable", "The operation would move only part of a dynamic array. Change the formula at its source first.");
    }
  }
  return anchor && { ...range, startRow: anchor.row, startColumn: anchor.column,
    endRow: range.endRow + rows, endColumn: range.endColumn + columns };
}

/**
 * @param prior - Published array ownership.
 * @param changes - Pending input changes, including source replacements.
 * @param positions - Actual positional steps.
 */
export function assertWorkbookSpillWrites(prior: ReturnType<typeof indexWorkbookFormulaSpills>,
  changes: readonly WorkbookCellChange[], positions: readonly WorkbookPositionEdit[]): void {
  const output = positions.length ? indexWorkbookFormulaSpills(prior.entries.flatMap(spill => {
    const range = moveWorkbookSpillRange(spill.range, positions);
    return range ? [{ ...spill, range }] : [];
  })) : prior;
  const replacements = new Map<string, Set<number>>();
  for (const { address } of changes) {
    const cells = replacements.get(address.sheetId) ?? new Set<number>();
    cells.add(draftCellKey(address));
    replacements.set(address.sheetId, cells);
  }
  for (const { address, after } of changes) {
    if (!after) continue;
    const spill = output.at(address);
    if (!spill || workbookSpillOffset(spill, address) === 0) continue;
    const anchor = workbookSpillAnchor(spill.range);
    if (!replacements.get(anchor.sheetId)?.has(draftCellKey(anchor))) {
      throw new WorkbookError("command-unavailable", "This cell is a dynamic array result. Edit the formula at its source.");
    }
  }
}

/** @param spills - Arrays visible in the latest private stage. @param before - Its cumulative patch.
 * @param after - The new cumulative patch containing the next step. */
export function assertWorkbookStagedSpillWrites(spills: readonly WorkbookFormulaSpill[], before: WorkbookDraft, after: WorkbookDraft): void {
  if (!spills.length) return;
  const sheets = new Map<string, Map<number, WorkbookCellChange>>();
  for (const change of before.changes) {
    const cells = sheets.get(change.address.sheetId) ?? new Map<number, WorkbookCellChange>();
    cells.set(draftCellKey(change.address), { address: change.address, before: change.after, after: change.before });
    sheets.set(change.address.sheetId, cells);
  }
  for (const change of after.changes) {
    const cells = sheets.get(change.address.sheetId) ?? new Map<number, WorkbookCellChange>();
    const key = draftCellKey(change.address);
    const prior = cells.get(key);
    cells.set(key, { address: change.address, before: prior ? prior.before : change.before, after: change.after });
    sheets.set(change.address.sheetId, cells);
  }
  const edits = [...sheets.values()].flatMap(cells => [...cells.values()].filter(({ before, after }) => !sameWorkbookInputValue(before, after)));
  const positions = after.positionEdits?.slice(before.positionEdits?.length ?? 0) ?? [];
  assertWorkbookSpillWrites(indexWorkbookFormulaSpills(spills), edits, positions);
}
