import {
  copyWorkbookWorksheetSorts, sameWorkbookSortRange, sameWorkbookSortState, sameWorkbookWorksheetSorts,
  workbookFilterSortBody, workbookSortKeyRange
} from "../../../data/sort/state";
import type { WorkbookSortState, WorkbookWorksheetSortChange, WorkbookWorksheetSortScope, WorkbookWorksheetSorts } from "../../../data/sort/types";
import { formatWorkbookColumn, workbookRangeContains, workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { mapWorkbookShiftReference, workbookCellShiftWriteRange } from "../../../structure/cell-shift";
import { mapWorkbookRange } from "../../../structure/map";
import { mapWorkbookMovedReference, workbookAxisMoveRanges } from "../../../structure/move";
import { isWorkbookAxisMove, isWorkbookCellShift } from "../../../structure/positions";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift } from "../../../structure/types";
import type { WorkbookDraftSource } from "../../types";

const owners = ["worksheet", "filter"] as const;

/** @param source - Published sort states and live write authority. @param scopes - Scopes checked again at publication.
 * @returns Reversible worksheet metadata alongside the cell permutation. */
export function createWorkbookSortDraft(source: WorkbookDraftSource, scopes: WorkbookRange[]) {
  const changes = new Map<string, WorkbookWorksheetSortChange>();

  /** @param sheetId - Stable worksheet ID. @returns Current draft criteria. */
  function read(sheetId: string): WorkbookWorksheetSorts | null {
    const change = changes.get(sheetId);
    return change ? change.after : source.sorts(sheetId);
  }

  /** @param sheetId - Affected worksheet. @param value - Successor criteria. @param filter - Current filter bounds.
   * @param fromInput - Whether an authorized edit only extended the owner, retaining its existing keys. */
  function write(sheetId: string, value: WorkbookWorksheetSorts | null, filter?: WorkbookRange, fromInput = false): void {
    const current = read(sheetId);
    const next = copyWorkbookWorksheetSorts(value, sheetId, filter);
    if (sameWorkbookWorksheetSorts(current, next)) return;
    const affected = fromInput ? [] : owners.flatMap(owner => {
      const previous = current?.[owner], successor = next?.[owner];
      return sameWorkbookSortState(previous, successor) ? [] : [previous?.range, successor?.range].filter(range => range !== undefined);
    });
    source.authorize(affected);
    scopes.push(...affected);
    const before = source.sorts(sheetId);
    if (sameWorkbookWorksheetSorts(before, next)) changes.delete(sheetId);
    else changes.set(sheetId, Object.freeze({ sheetId, before, after: next }));
  }

  return {
    read, write,
    /** @param scope - Native owner. @param state - Applied criteria. @param filter - Current filter bounds. */
    save(scope: WorkbookWorksheetSortScope, state: WorkbookSortState, filter?: WorkbookRange): void {
      const { sheetId } = state.range;
      write(sheetId, { ...read(sheetId), [scope]: state }, filter);
    },
    /** @param sheetId - Affected worksheet. @param filter - Bounds of its current filter after a filter command.
     * @param follow - The source of an expansion that should retain the existing filter's keys. */
    reconcileFilter(sheetId: string, filter?: WorkbookRange, follow?: "explicit" | "input"): void {
      const current = read(sheetId);
      const body = workbookFilterSortBody(filter);
      const saved = current?.filter;
      if (!saved || body && sameWorkbookSortRange(saved.range, body)) return;
      const previous = saved.range;
      // Growth retains the comparison lanes and only extends the records owned by this filter.
      if (follow && body && body.startRow === previous.startRow && body.startColumn === previous.startColumn
        && body.endColumn === previous.endColumn && body.endRow > previous.endRow) {
        write(sheetId, { worksheet: current?.worksheet, filter: { ...saved, range: body } }, filter, follow === "input");
      } else write(sheetId, { worksheet: current?.worksheet });
    },
    /** @param edit - Axis or regional structural change. @param filter - Already relocated filter bounds. */
    relocate(edit: WorkbookAxisSplice | WorkbookCellShift | WorkbookAxisMove, filter?: WorkbookRange): void {
      const current = read(edit.sheetId);
      if (!current) return;
      const filterBody = workbookFilterSortBody(filter);
      const worksheet = current.worksheet && relocateSort(current.worksheet, edit);
      const filtered = current.filter && filterBody && relocateSort(current.filter, edit, filterBody);
      write(edit.sheetId, { worksheet, filter: filtered }, filter);
    },
    /** @param from - Original worksheet. @param to - Copy's new ID. @param filter - Copied filter bounds. */
    duplicate(from: string, to: string, filter?: WorkbookRange): void {
      const current = read(from);
      if (!current) return;
      /** @param state - Criteria of the original sheet. @returns The same definition in the copy's coordinates. */
      const copy = (state?: WorkbookSortState) => state && { ...state, range: { ...state.range, sheetId: to } };
      write(to, { worksheet: copy(current.worksheet), filter: copy(current.filter) }, filter);
    },
    /** @returns Final changes relative to the published revision. */
    changes: () => Object.freeze([...changes.values()])
  };
}

/** @param state - Criteria in pre-edit coordinates. @param edit - One structural change.
 * @param filterBody - Complete data rectangle of the already relocated filter when this state belongs to it.
 * @returns Criteria in successor coordinates when the sort remains representable. */
function relocateSort(state: WorkbookSortState, edit: WorkbookAxisSplice | WorkbookCellShift | WorkbookAxisMove,
  filterBody?: WorkbookRange): WorkbookSortState | undefined {
  const source = state.range;
  if (isWorkbookCellShift(edit)) {
    const scope = workbookCellShiftWriteRange(edit);
    if (!workbookRangesOverlap(scope, source)) return state;
    // A sort describes one rectangle. A regional shift across only some of its lanes breaks that ownership.
    if (edit.direction === "right" || edit.direction === "left"
      ? source.startRow < scope.startRow || source.endRow > scope.endRow
      : source.startColumn < scope.startColumn || source.endColumn > scope.endColumn) return;
  }
  if (isWorkbookAxisMove(edit)) {
    const bands = workbookAxisMoveRanges(edit);
    if (!bands.some(band => workbookRangesOverlap(band, source))) return state;
    if (!workbookRangeContains(bands[0], source)) return;
  }
  /** @param range - Rectangular reference in original coordinates. @returns Its remaining geometry. */
  const map = (range: WorkbookRange) => isWorkbookAxisMove(edit) ? mapWorkbookMovedReference(range, edit)
    : isWorkbookCellShift(edit) ? mapWorkbookShiftReference(range, edit) : mapWorkbookRange(range, edit);
  const range = filterBody ?? map(source);
  if (!range) return;
  if (state.axis === "column") {
    if (range.startColumn === range.endColumn) return;
    const keys = state.keys.flatMap(key => {
      const lane = map(workbookSortKeyRange(source, key));
      return lane ? [{ ...key, row: lane.startRow + 1 }] : [];
    });
    if (keys.length) return { ...state, range, keys };
  } else {
    if (range.startRow === range.endRow) return;
    const keys = state.keys.flatMap(key => {
      const lane = map(workbookSortKeyRange(source, key));
      return lane ? [{ ...key, column: formatWorkbookColumn(lane.startColumn) }] : [];
    });
    if (keys.length) return { ...state, range, keys };
  }
}
