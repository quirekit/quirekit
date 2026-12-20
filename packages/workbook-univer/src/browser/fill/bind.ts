import { RANGE_TYPE } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { AUTO_FILL_APPLY_TYPE, AutoFillCommand, SetSelectionsOperation,
  type IAutoFillCommandParams, type ISetSelectionsOperationParams } from "@univerjs/sheets";
import { isVerticalWorkbookFill, workbookFilterHidesRows, workbookRangeContains, type WorkbookFillDirection, type WorkbookFillOptions,
  type WorkbookRange } from "@quirekit/workbook";
import type { WorkbookGridOptions, WorkbookGridSelection } from "../types";

/** @param source - Native sample rectangle. @param target - Selection including the source.
 * @returns Direction away from the one edge extended by the gesture. */
function fillDirection(source: WorkbookRange, target: WorkbookRange): WorkbookFillDirection | undefined {
  if (!workbookRangeContains(target, source)) return;
  if (source.startColumn === target.startColumn && source.endColumn === target.endColumn) {
    if (source.startRow === target.startRow && source.endRow < target.endRow) return "down";
    if (source.endRow === target.endRow && source.startRow > target.startRow) return "up";
  } else if (source.startRow === target.startRow && source.endRow === target.endRow) {
    if (source.startColumn === target.startColumn && source.endColumn < target.endColumn) return "right";
    if (source.endColumn === target.endColumn && source.startColumn > target.startColumn) return "left";
  }
}

/** @param api - Native grid event source. @param options - Workbook command and policy authority.
 * @param selection - Current native selection. @param available - Whether the grid owns the gesture now.
 * @param extend - Reflects a successfully filled rectangle if the source selection is still active.
 * @returns Disposes the gesture and command subscriptions together. */
export function bindGridFill(api: FUniver, options: WorkbookGridOptions, selection: () => WorkbookGridSelection | null,
  available: () => boolean, extend: (source: WorkbookGridSelection, target: WorkbookRange) => boolean): () => void {
  const { workbook, parent } = options;
  let gesture: { revision: number; copy: boolean; pointer: number; current: () => boolean } | undefined;

  /** @param event - Native pointer press inside this grid. */
  function capture(event: PointerEvent): void {
    if (event.button !== 0 || !available()) return;
    // Capture only view identities. No cells or row permutations are traversed during the gesture.
    const view = options.allowFilteredFill || options.allowSortedFill ? options.filterView : undefined;
    const sheetId = view && api.getActiveWorkbook()?.getActiveSheet().getSheetId();
    const order = sheetId && view?.rowProjection?.(sheetId);
    const rows = sheetId && view?.rows(sheetId);
    gesture = { revision: workbook.revision, copy: event.ctrlKey || event.metaKey, pointer: event.pointerId,
      current: () => !sheetId || order === view?.rowProjection?.(sheetId) && rows === view?.rows(sheetId) };
  }
  /** @param event - Release on any surface, including outside the current viewport. */
  function released(event: PointerEvent): void {
    if (gesture?.pointer === event.pointerId) gesture.copy = event.ctrlKey || event.metaKey;
  }
  /** @param event - Pointer whose native drag was cancelled. */
  function cancel(event: PointerEvent): void {
    if (gesture?.pointer === event.pointerId) gesture = undefined;
  }
  parent.addEventListener("pointerdown", capture, true);
  parent.ownerDocument.addEventListener("pointerup", released, true);
  parent.ownerDocument.addEventListener("pointercancel", cancel, true);

  const intercept = api.addEvent(api.Event.BeforeCommandExecute, event => {
    if (event.id === SetSelectionsOperation.id && workbook.isEditable()) {
      const selection = (event.params as ISetSelectionsOperationParams | undefined)?.selections.at(-1);
      if (selection?.range.rangeType === RANGE_TYPE.NORMAL && selection.style?.autofillSize !== 5) {
        // Fit the native hit area to the workbench's compact cells without capturing ordinary adjacent clicks.
        selection.style = { ...selection.style, autofillSize: 5 };
      }
      return;
    }
    if (event.id !== AutoFillCommand.id) return;
    event.cancel = true;
    const capture = gesture;
    gesture = undefined;
    const selected = selection();
    if (!available() || !selected || selected.axis || selected.ranges || !workbook.isEditable()) return;
    const { sourceRange, targetRange, subUnitId, applyType } = event.params as IAutoFillCommandParams;
    const { sheetId } = selected.range;
    if (subUnitId && subUnitId !== sheetId) return;
    const source: WorkbookRange = { ...sourceRange, sheetId };
    const target: WorkbookRange = { ...targetRange, sheetId };
    const direction = fillDirection(source, target);
    if (!direction) return;
    const vertical = isVerticalWorkbookFill(direction);
    const revision = applyType === undefined ? capture?.revision ?? workbook.revision : workbook.revision;
    if (revision !== workbook.revision) {
      options.onError(new Error("工作簿在拖动期间已更新，请重新选择填充范围。"));
      return;
    }
    if (!(options.allowSortedFill && options.onFill) && options.filterView?.rowProjection?.(sheetId)?.affects(target)) {
      options.onError(new Error("填充涉及个人排序，请切回默认视图后填充。"));
      return;
    }
    if (!(options.allowFilteredFill && options.onFill) && options.filterView && workbookFilterHidesRows(target, options.filterView.rows(sheetId))) {
      options.onError(new Error("填充区域包含筛选隐藏的行，请选择连续可见的区域。"));
      return;
    }
    const sourceLength = vertical ? source.endRow - source.startRow + 1 : source.endColumn - source.startColumn + 1;
    const params: WorkbookFillOptions = {
      direction, sourceLength, mode: applyType === AUTO_FILL_APPLY_TYPE.COPY || capture?.copy ? "copy" : "series", overwrite: true
    };
    void Promise.resolve().then(async () => {
      if (capture && !capture.current()) throw new Error("个人视图已更新，请重新选择填充范围。");
      if (!options.onFill) {
        if (await options.onEdit([{ name: "fillCells", target, params }], revision) !== false && available()) extend(selected, target);
        return;
      }
      const receipt = await options.onFill(target, params, revision);
      if (receipt && available() && workbook.revision === receipt.revision && extend(selected, target)) {
        options.onFillComplete?.(target, params, receipt);
      }
    }).catch(options.onError);
  });
  return () => {
    intercept.dispose();
    parent.removeEventListener("pointerdown", capture, true);
    parent.ownerDocument.removeEventListener("pointerup", released, true);
    parent.ownerDocument.removeEventListener("pointercancel", cancel, true);
  };
}
