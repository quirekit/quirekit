import { RANGE_TYPE } from "@univerjs/core";
import type { FUniver } from "@univerjs/core/facade";
import { MoveRangeCommand, type IMoveRangeCommandParams } from "@univerjs/sheets";
import { workbookRangeAxisSpan } from "@quirekit/workbook";
import { readGridSelection } from "./selection";
import type { UniverGridWorkbook, WorkbookGridOptions } from "./types";

// Univer's sheet UI sends this command when its selection-border preview is dropped.
const nativeMoveRangeConfirmation = "sheet.command.move-range-confirm";

/** Source authority captured before native selection hit testing. */
interface AxisMoveGesture {
  /** Primary pointer that owns the move. */
  readonly pointer: number;
  /** Selected direction. */
  readonly axis: "row" | "column";
  /** Selected worksheet. */
  readonly sheetId: string;
  /** Zero-based first selected position. */
  readonly first: number;
  /** Zero-based last selected position. */
  readonly last: number;
  /** Published revision at press time. */
  readonly revision: number;
  /** Press position on the selected axis in browser CSS pixels. */
  readonly origin: number;
  /** Whether this gesture crossed the drag threshold. */
  moved: boolean;
}

/**
 * @param api - Native command events. @param grid - Mounted native workbook and active selection.
 * @param options - Canonical workbook and host confirmation. @param available - Whether the grid can start a move.
 * @returns Cleanup owned by the current native projection.
 */
export function bindGridAxisMoves(api: FUniver, grid: UniverGridWorkbook, options: WorkbookGridOptions, available: () => boolean): () => void {
  const { parent, workbook, onAxisMove, cellSelectionTool } = options;
  const owner = parent.ownerDocument;
  const view = owner.defaultView;
  const listeners = new AbortController();
  let releaseTimer: number | undefined;
  let gesture: AxisMoveGesture | undefined;

  /** @param event - Primary press before the canvas starts its move preview. */
  function press(event: PointerEvent): void {
    gesture = undefined;
    if (!onAxisMove || !event.isPrimary || event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey
      || !available() || !workbook.isEditable() || cellSelectionTool?.isActive()) return;
    const { range, axis } = readGridSelection(grid.getActiveSheet());
    if (axis) gesture = { pointer: event.pointerId, axis, sheetId: range.sheetId, revision: workbook.revision,
      ...workbookRangeAxisSpan(range, axis), origin: axis === "row" ? event.clientY : event.clientX, moved: false };
  }

  const commands = api.addEvent(api.Event.BeforeCommandExecute, event => {
    if (event.id !== nativeMoveRangeConfirmation && event.id !== MoveRangeCommand.id) return;
    event.cancel = true;
    if (event.id !== nativeMoveRangeConfirmation) return;
    const captured = gesture;
    gesture = undefined;
    if (!captured?.moved || !available() || !workbook.isEditable() || cellSelectionTool?.isActive()) return;
    const params = event.params as IMoveRangeCommandParams | undefined;
    if (!params?.fromRange || !params.toRange) return;
    const { range, axis } = readGridSelection(grid.getActiveSheet());
    if (axis !== captured.axis || range.sheetId !== captured.sheetId
      || [params.fromSubUnitId, params.toSubUnitId].some(id => id !== undefined && id !== range.sheetId)
      || [params.fromUnitId, params.toUnitId].some(id => id !== undefined && id !== grid.getId())
      || params.fromRange.rangeType !== (axis === "row" ? RANGE_TYPE.ROW : RANGE_TYPE.COLUMN)) return;
    const { first, last } = workbookRangeAxisSpan(range, axis);
    const fromFirst = axis === "row" ? params.fromRange.startRow : params.fromRange.startColumn;
    const fromLast = axis === "row" ? params.fromRange.endRow : params.fromRange.endColumn;
    const toFirst = axis === "row" ? params.toRange.startRow : params.toRange.startColumn;
    if (first !== captured.first || last !== captured.last || fromFirst !== first || fromLast !== last || toFirst === first) return;
    if (axis === "row" && options.filterView?.rowProjection?.(range.sheetId)) {
      options.onError(new Error("请退出个人排序后移动整行。"));
      return;
    }
    // Native canvas input has finished by the time a canonical commit may replace the projection.
    queueMicrotask(() => onAxisMove?.({ target: range, axis, destination: toFirst + 1, revision: captured.revision }));
  });

  parent.addEventListener("pointerdown", press, { capture: true, signal: listeners.signal });
  owner.addEventListener("pointermove", event => {
    if (!gesture || gesture.moved || gesture.pointer !== event.pointerId) return;
    const position = gesture.axis === "row" ? event.clientY : event.clientX;
    // A border click must never reuse a preview from an earlier canceled drag.
    gesture.moved = Math.abs(position - gesture.origin) >= 3;
  }, { capture: true, signal: listeners.signal });
  owner.addEventListener("pointerup", event => {
    const released = gesture;
    if (released?.pointer !== event.pointerId) return;
    // The browser can run microtasks between capture and the canvas's drop listener.
    view?.clearTimeout(releaseTimer);
    releaseTimer = view?.setTimeout(() => { if (gesture === released) gesture = undefined; });
  }, { capture: true, signal: listeners.signal });
  owner.addEventListener("pointercancel", event => {
    if (gesture?.pointer === event.pointerId) gesture = undefined;
  }, { capture: true, signal: listeners.signal });
  owner.addEventListener("keydown", event => { if (event.key === "Escape") gesture = undefined; }, { capture: true, signal: listeners.signal });
  view?.addEventListener("blur", () => { gesture = undefined; }, { signal: listeners.signal });
  return () => { listeners.abort(); view?.clearTimeout(releaseTimer); commands.dispose(); };
}
