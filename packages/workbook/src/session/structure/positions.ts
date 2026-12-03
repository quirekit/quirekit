import { WorkbookError } from "../../model/error";
import type { WorkbookStructuredTable } from "../../data/structured-table/types";
import type { WorkbookPresentationMetadata, WorkbookSnapshot } from "../../model/types";
import type { WorkbookAppearance } from "../../presentation/types";
import { projectWorkbookStructuredTables } from "../../presentation/table/styles/managed";
import { projectWorkbookAppearance } from "../../structure/appearance";
import { copyWorkbookPositionEdit, isWorkbookAxisMove, isWorkbookAxisSplice, isWorkbookCellShift, isWorkbookRangeOrder, isWorkbookSort, reverseWorkbookPositionEdit,
  validateWorkbookPositionEdit, workbookPositionEdits, workbookPositionLog, workbookRangeOrderRange } from "../../structure/positions";
import type { WorkbookPositionEdit, WorkbookWorksheetIdentity } from "../../structure/types";

/** @param edits - Ordered exact changes. @returns Compact position details for candidates and receipts. */
export function workbookPositionEffects(edits: readonly WorkbookPositionEdit[] = []) {
  const axes = edits.filter(isWorkbookAxisSplice);
  const moves = edits.filter(isWorkbookAxisMove);
  const shifts = edits.filter(isWorkbookCellShift);
  const orders = edits.filter(isWorkbookSort);
  const sorted = orders.filter(order => order.axis === undefined).map(order => Object.freeze(workbookRangeOrderRange(order)));
  const sortedColumns = orders.filter(order => order.axis === "column").map(order => Object.freeze(workbookRangeOrderRange(order)));
  return {
    ...(axes.length && { axisSplices: Object.freeze(axes) }),
    ...(moves.length && { axisMoves: Object.freeze(moves) }),
    ...(shifts.length && { cellShifts: Object.freeze(shifts) }),
    ...(sorted.length && { sortedRanges: Object.freeze(sorted) }),
    ...(sortedColumns.length && { sortedColumnRanges: Object.freeze(sortedColumns) })
  };
}

/** @param initial - Opened checkpoint. @param source - Retained, unmodified file appearance.
 * @param identities - Validated directory metadata at the initial revision. @param initialTables - Authored table definitions.
 * @returns The positional state published with cell and format changes. */
export function createWorkbookStructure(initial: WorkbookSnapshot, source: WorkbookAppearance | undefined, identities: readonly WorkbookWorksheetIdentity[],
  initialTables: readonly WorkbookStructuredTable[]) {
  const sheets = new Set(initial.sheets.map(sheet => sheet.id));
  let log = workbookPositionEdits(initial).map(edit => {
    validateWorkbookPositionEdit(edit);
    if (!sheets.has(edit.sheetId)) throw new WorkbookError("unknown-sheet", "A structural edit refers to a missing worksheet.");
    return copyWorkbookPositionEdit(edit);
  });
  let directory = identities;
  let base = projectWorkbookAppearance(source, log, directory);
  let tables = initialTables;
  let appearance = projectWorkbookStructuredTables(base, tables, "replace");
  return {
    /** @returns Current positions of the retained source styles and worksheet layout. */
    appearance: () => appearance,
    /** @param snapshot - Committed values and formats. @returns Serializable checkpoint at the same revision. */
    checkpoint<Checkpoint extends WorkbookPresentationMetadata>(snapshot: Checkpoint): Checkpoint {
      if (!log.length) return snapshot;
      const live = new Set(snapshot.sheets.map(sheet => sheet.id));
      return { ...snapshot, ...workbookPositionLog(log.filter(edit => live.has(edit.sheetId))) };
    },
    /** @param steps - Original edits, even on undo. @param undo - Whether to remove the last structural steps.
     * @param worksheets - Proposed directory, when it also changes. @param nextTables - Table definitions after the same edit.
     * @returns Detached positional state ready to publish at the cell revision. */
    stage(steps: readonly WorkbookPositionEdit[], undo: boolean, worksheets?: readonly WorkbookWorksheetIdentity[], nextTables = tables) {
      if (undo && (steps.length > log.length || steps.some((step, index) => !sameWorkbookPositionStep(step, log[log.length - steps.length + index]!)))) {
        throw new WorkbookError("stale-revision", "Later worksheet structure changes prevent reversing this position edit.");
      }
      const next = undo ? log.slice(0, log.length - steps.length) : [...log, ...steps];
      const positioned = undo || worksheets ? projectWorkbookAppearance(source, next, worksheets ?? directory) : projectWorkbookAppearance(base, steps);
      const projected = projectWorkbookStructuredTables(positioned, nextTables, "replace");
      const move = undo ? Object.freeze([...steps].reverse().map(reverseWorkbookPositionEdit)) : steps;
      return {
        move, appearance: projected,
        /** Installs position changes only after the other transaction checks succeed. */
        publish() {
          log = next;
          base = positioned;
          tables = nextTables;
          appearance = projected;
          if (worksheets) directory = worksheets;
        }
      };
    }
  };
}

/** @param step - Original position edit. @param current - Current history step at the corresponding index.
 * @returns Whether the structure log can reverse this exact edit as a suffix. */
function sameWorkbookPositionStep(step: WorkbookPositionEdit, current: WorkbookPositionEdit): boolean {
  if (step.sheetId !== current.sheetId) return false;
  if (isWorkbookAxisMove(step)) return isWorkbookAxisMove(current) && step.axis === current.axis && step.index === current.index
    && step.count === current.count && step.destination === current.destination;
  if (isWorkbookRangeOrder(step)) {
    return isWorkbookRangeOrder(current) && step.axis === current.axis && step.startRow === current.startRow && step.endRow === current.endRow
      && step.startColumn === current.startColumn && step.endColumn === current.endColumn && step.purpose === current.purpose
      && step.destinations.length === current.destinations.length && step.destinations.every((row, index) => row === current.destinations[index]);
  }
  if (isWorkbookCellShift(step)) {
    return isWorkbookCellShift(current) && step.direction === current.direction && step.totalsTableId === current.totalsTableId && step.startRow === current.startRow
      && step.endRow === current.endRow && step.startColumn === current.startColumn && step.endColumn === current.endColumn;
  }
  return isWorkbookAxisSplice(current) && step.kind === current.kind && step.axis === current.axis && step.index === current.index
    && step.count === current.count && step.copy?.sheetId === current.copy?.sheetId && step.copy?.index === current.copy?.index;
}
