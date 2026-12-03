import { workbookRows } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { copyWorkbookCheckboxes, patchWorkbookCheckboxes, sameWorkbookCheckboxes } from "../../../presentation/checkbox/ranges";
import type { WorkbookCheckboxChange } from "../../../presentation/checkbox/types";
import { mapWorkbookShiftCoverage } from "../../../structure/cell-shift";
import { mapWorkbookCopiedInsertionCoverage } from "../../../structure/copy/coverage";
import { mapWorkbookRange } from "../../../structure/map";
import { mapWorkbookMovedCoverage } from "../../../structure/move";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift } from "../../../structure/types";

/** @param published - Worksheet checkbox coverage at the basis revision. @returns Reversible range edits. */
export function createWorkbookCheckboxDraft(published: (sheetId: string) => readonly WorkbookRange[]) {
  const pending = new Map<string, readonly WorkbookRange[]>();
  /** @param id - Worksheet identity. @returns Coverage after any preceding commands in this transaction. */
  function read(id: string): readonly WorkbookRange[] { return pending.get(id) ?? published(id); }
  return {
    read,
    /** @param id - Destination after opening the gap. @param ranges - Disjoint copied coverage. */
    appendCopies(id: string, ranges: readonly WorkbookRange[]): void {
      if (ranges.length) pending.set(id, [...read(id), ...ranges]);
    },
    /** @param target - Area to change. @param enabled - Desired checkbox state. */
    set(target: WorkbookRange, enabled: boolean): void {
      pending.set(target.sheetId, patchWorkbookCheckboxes(read(target.sheetId), target, enabled));
    },
    /** @param splice - Current worksheet structure change. */
    relocate(splice: WorkbookAxisSplice): void {
      const areas = read(splice.sheetId);
      if (!areas.length) return;
      pending.set(splice.sheetId, areas.flatMap(range => {
        if (splice.copy) return mapWorkbookCopiedInsertionCoverage(range, splice);
        const next = mapWorkbookRange(range, splice);
        if (!next) return [];
        // A column type continues to cover future rows after a deletion shifts the occupied tail.
        return [splice.axis === "row" && range.endRow === workbookRows - 1 ? { ...next, endRow: range.endRow } : next];
      }));
    },
    /** @param shift - Regional movement of the cells that own checkbox controls. */
    shift(shift: WorkbookCellShift): void {
      const areas = read(shift.sheetId);
      if (areas.length) pending.set(shift.sheetId, areas.flatMap(range => mapWorkbookShiftCoverage(range, shift)));
    },
    /** @param move - Whole-axis movement carrying controls with their cells. */
    move(move: WorkbookAxisMove): void {
      const areas = read(move.sheetId);
      if (areas.length) pending.set(move.sheetId, areas.flatMap(range => mapWorkbookMovedCoverage(range, move)));
    },
    /** @param sheetId - Copied worksheet. @param copyId - New owner of the copied coverage. */
    duplicate(sheetId: string, copyId: string): void {
      const areas = read(sheetId);
      if (areas.length) pending.set(copyId, areas.map(range => ({ ...range, sheetId: copyId })));
    },
    /** @param sheetId - Removed worksheet. */
    remove(sheetId: string): void { if (read(sheetId).length) pending.set(sheetId, []); },
    /** @returns Net checkbox changes with immutable basis and target ranges. */
    changes(): readonly WorkbookCheckboxChange[] {
      return Object.freeze([...pending].flatMap(([sheetId, ranges]) => {
        const before = published(sheetId);
        const after = copyWorkbookCheckboxes(sheetId, ranges).ranges;
        return sameWorkbookCheckboxes(before, after) ? [] : [Object.freeze({ sheetId, before, after })];
      }));
    }
  };
}
