import { WorkbookError } from "../../../model/error";
import { workbookRangeContains, workbookRangeSize, workbookRangesOverlap } from "../../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../../model/types";
import { indexWorkbookMerges, workbookMergeKey } from "../../../presentation/merge/model";
import type { WorkbookMergeAction, WorkbookMergeChange } from "../../../presentation/merge/types";
import { mapWorkbookShiftReference, workbookCellShiftOverflows } from "../../../structure/cell-shift";
import { mapWorkbookRange, workbookAxisLength } from "../../../structure/map";
import { mapWorkbookMovedReference, WorkbookAxisMoveConfirmationRequired, workbookAxisMoveRanges } from "../../../structure/move";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift } from "../../../structure/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { draftDataResult } from "../../calculation/draft-result";
import { fillSplitCells, mergeInputs, mergeRectangles } from "./operations";

/** @param source - Published worksheet geometry and values. @param overlay - Staged inputs.
 * @param scopes - Additional authorization scopes. @returns Isolated changes to merged rectangles. */
export function createWorkbookMergeDraft(source: WorkbookDraftSource, overlay: ReturnType<typeof createWorkbookOverlay>, scopes: WorkbookRange[]) {
  const states = new Map<string, ReturnType<typeof indexWorkbookMerges>>();

  /** @param sheetId - Stable sheet identity. @returns Indexed geometry in the current draft. */
  function read(sheetId: string) {
    return states.get(sheetId) ?? source.mergeIndex(sheetId);
  }

  return {
    /** @param address - Destination for a new input. @returns Whether the cell is covered by another anchor. */
    covered(address: WorkbookAddress): boolean {
      return read(address.sheetId).covered(address);
    },
    /** @param target - Proposed selection. @returns Whether it intersects a current merge rectangle. */
    intersects(target: WorkbookRange): boolean {
      return read(target.sheetId).overlapping(target).length > 0;
    },
    /** @param target - Proposed selection. @returns Merges intersecting the current draft geometry. */
    overlapping(target: WorkbookRange): readonly WorkbookRange[] { return read(target.sheetId).overlapping(target); },
    /** @param sheetId - Destination sheet. @param ranges - Complete copied merges in the newly inserted band. */
    appendCopies(sheetId: string, ranges: readonly WorkbookRange[]): void {
      if (ranges.length) states.set(sheetId, indexWorkbookMerges(sheetId, [...read(sheetId).ranges, ...ranges]));
    },
    /** @param target - Requested write rectangle. @param action - Merge or split policy.
     * @param inputsChanged - Whether evaluated values are stale. @returns Whether the operation also changed inputs. */
    edit(target: WorkbookRange, action: WorkbookMergeAction, inputsChanged: boolean): boolean {
      const { sheetId } = target;
      const previous = read(sheetId);
      if (action.kind === "unmerge") {
        const removed = previous.overlapping(target);
        if (!removed.length) return false;
        source.authorize(removed);
        for (const range of removed) scopes.push(range);
        const gone = new Set(removed.map(workbookMergeKey));
        states.set(sheetId, indexWorkbookMerges(sheetId, previous.ranges.filter(range => !gone.has(workbookMergeKey(range)))));
        return action.fill === true && fillSplitCells(removed, overlay, source.translate);
      }
      /** @param address - Formula or value needed by the chosen merge mode. @returns Current calculation or literal value. */
      function result(address: WorkbookAddress) { return draftDataResult(overlay, source, address, inputsChanged); }
      const ranges = mergeRectangles(target, action.mode, result);
      const additions = ranges.filter(range => {
        const hit = previous.overlapping(range);
        if (!hit.length) return true;
        if (hit.length === 1 && workbookMergeKey(hit[0]!) === workbookMergeKey(range)) return false;
        throw new WorkbookError("invalid-input", "Merge ranges overlap. Split the existing merge first.");
      });
      // Validate geometry before clearing any covered inputs. A rejected batch never publishes its draft.
      if (additions.length) states.set(sheetId, indexWorkbookMerges(sheetId, [...previous.ranges, ...additions]));
      let changed = false;
      for (const range of ranges) if (mergeInputs(range, action, overlay, result)) changed = true;
      return changed;
    },
    /** @param splice - Ordered axis change moving cells and merge boundaries together. */
    relocate(splice: WorkbookAxisSplice): void {
      const { sheetId, axis, count, kind } = splice;
      const ranges = read(sheetId).ranges;
      if (!ranges.length) return;
      const endpoint = axis === "row" ? "endRow" : "endColumn";
      if (kind === "insert" && ranges.some(range => range[endpoint] >= workbookAxisLength(axis) - count)) {
        throw new WorkbookError("resource-limit", "This insertion would push a merged range outside the worksheet.");
      }
      states.set(sheetId, indexWorkbookMerges(sheetId, ranges.flatMap(range => {
        const next = mapWorkbookRange(range, splice);
        return next && workbookRangeSize(next) > 1 ? [next] : [];
      })));
    },
    /** @param shift - Regional movement. @param scope - Lanes affected by this edit. */
    shift(shift: WorkbookCellShift, scope: WorkbookRange): void {
      const { sheetId, direction } = shift;
      const deleting = direction === "up" || direction === "left";
      const state = read(sheetId);
      if (!state.overlapping(scope).length) return;
      const ranges = state.ranges.flatMap(range => {
        if (!workbookRangesOverlap(range, scope)) return [range];
        if (deleting && workbookRangeContains(shift, range)) return [];
        if (!workbookRangeContains(scope, range) || deleting && workbookRangesOverlap(shift, range)) {
          throw new WorkbookError("command-unavailable", "请先拆分被局部插删切开的合并单元格。");
        }
        if (workbookCellShiftOverflows(range, shift)) {
          throw new WorkbookError("resource-limit", "This insertion would push a merged range outside the worksheet.");
        }
        return mapWorkbookShiftReference(range, shift) ?? [];
      });
      states.set(sheetId, indexWorkbookMerges(sheetId, ranges));
    },
    /** @param move - Complete source and destination bands. @param replace - Permission to remove destination merges. */
    move(move: WorkbookAxisMove, replace: boolean): void {
      const { sheetId } = move;
      const [from, to] = workbookAxisMoveRanges(move);
      const previous = read(sheetId);
      if (!previous.overlapping(from).length && !previous.overlapping(to).length) return;
      const ranges = previous.ranges.flatMap(range => {
        if (workbookRangeContains(from, range)) return [mapWorkbookMovedReference(range, move)!];
        if (workbookRangesOverlap(from, range) || workbookRangesOverlap(to, range) && !workbookRangeContains(to, range)) {
          throw new WorkbookError("command-unavailable", "移动会切开合并区域，请选择完整的合并区域或先拆分。");
        }
        if (!workbookRangeContains(to, range)) return [range];
        if (!replace) throw new WorkbookAxisMoveConfirmationRequired("移动会替换目标范围内的合并单元格。请确认后再移动。");
        return [];
      });
      states.set(sheetId, indexWorkbookMerges(sheetId, ranges));
    },
    /** @param from - Sheet being copied. @param to - New worksheet identity. */
    duplicate(from: string, to: string): void {
      const ranges = read(from).ranges;
      if (ranges.length) states.set(to, indexWorkbookMerges(to, ranges.map(range => ({ ...range, sheetId: to }))));
    },
    /** @param sheetId - Deleted worksheet whose merges must disappear with it. */
    deleteWorksheet(sheetId: string): void { states.set(sheetId, indexWorkbookMerges(sheetId, [])); },
    /** @returns Net disjoint merge differences per affected worksheet. */
    changes(): readonly WorkbookMergeChange[] {
      return Object.freeze([...states].flatMap(([sheetId, state]) => {
        const before = source.mergeIndex(sheetId).ranges;
        if (!before.length && !state.ranges.length) return [];
        const beforeKeys = new Set(before.map(workbookMergeKey)), afterKeys = new Set(state.ranges.map(workbookMergeKey));
        const added = state.ranges.filter(range => !beforeKeys.has(workbookMergeKey(range)));
        const removed = before.filter(range => !afterKeys.has(workbookMergeKey(range)));
        return added.length || removed.length ? [Object.freeze({ sheetId, added: Object.freeze(added), removed: Object.freeze(removed) })] : [];
      }));
    }
  };
}
