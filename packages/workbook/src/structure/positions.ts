import { WorkbookError } from "../model/error";
import { validateWorkbookRange } from "../model/range";
import type { WorkbookAddress, WorkbookRange } from "../model/types";
import { mapWorkbookAddress, validateWorkbookAxisSplice } from "./map";
import { mapWorkbookShiftAddress, validateWorkbookCellShift } from "./cell-shift";
import { mapWorkbookMovedAddress, validateWorkbookAxisMove } from "./move";
import { freezeWorkbookAxisCopy } from "./copy/contract";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift, WorkbookPositionEdit, WorkbookPositionLog, WorkbookRangeOrder, WorkbookRowOrder } from "./types";

/** @param edit - Serialized or committed position change. @returns Whether it splices an entire axis. */
export function isWorkbookAxisSplice(edit: WorkbookPositionEdit): edit is WorkbookAxisSplice {
  return "axis" in edit && !isWorkbookRangeOrder(edit) && !isWorkbookAxisMove(edit);
}

/** @param edit - Serialized or committed position change. @returns Whether it carries whole bands to another location. */
export function isWorkbookAxisMove(edit: WorkbookPositionEdit): edit is WorkbookAxisMove { return "kind" in edit && edit.kind === "move"; }

/** @param edit - Serialized or committed position change. @returns Whether it moves cells within selected lanes. */
export function isWorkbookCellShift(edit: WorkbookPositionEdit): edit is WorkbookCellShift {
  return "direction" in edit;
}

/** @param edit - Serialized or committed position change. @returns Whether it permutes cell records inside a rectangle. */
export function isWorkbookRangeOrder(edit: WorkbookPositionEdit): edit is WorkbookRangeOrder {
  return "destinations" in edit;
}

/** @param edit - Serialized or committed position change. @returns Whether it permutes a rectangle's rows. */
export function isWorkbookRowOrder(edit: WorkbookPositionEdit): edit is WorkbookRowOrder {
  return isWorkbookRangeOrder(edit) && edit.axis === undefined;
}

/** @param edit - Committed position change. @returns Whether it rearranges existing records within the same worksheet rectangle. */
export function isWorkbookSort(edit: WorkbookPositionEdit): edit is WorkbookRangeOrder & { readonly purpose?: undefined } {
  return isWorkbookRangeOrder(edit) && edit.purpose === undefined;
}

/** @param log - Checkpoint or copied source. @returns Ordered edits including older axis-only checkpoints. */
export function workbookPositionEdits(log: WorkbookPositionLog | undefined): readonly WorkbookPositionEdit[] {
  return log?.positionEdits ?? log?.axisSplices ?? [];
}

/** @param edits - Ordered source-relative changes. @returns Portable position history. */
export function workbookPositionLog(edits: readonly WorkbookPositionEdit[]): WorkbookPositionLog {
  const axes = edits.filter(isWorkbookAxisSplice);
  return {
    ...(axes.length && { axisSplices: Object.freeze(axes) }),
    ...(edits.length !== axes.length && { positionEdits: Object.freeze([...edits]) })
  };
}

/** @param order - Rectangle with records in original coordinates. @returns Rectangle without the permutation. */
export function workbookRangeOrderRange({ sheetId, startRow, endRow, startColumn, endColumn }: WorkbookRangeOrder): WorkbookRange {
  return { sheetId, startRow, endRow, startColumn, endColumn };
}

/** @param edit - Position change from a caller or saved workbook. */
export function validateWorkbookPositionEdit(edit: WorkbookPositionEdit): void {
  if (!edit || typeof edit !== "object" || Number(isWorkbookAxisSplice(edit)) + Number(isWorkbookAxisMove(edit))
    + Number(isWorkbookCellShift(edit)) + Number(isWorkbookRangeOrder(edit)) !== 1) {
    throw new WorkbookError("invalid-input", "A position edit must specify exactly one kind of movement.");
  }
  if (isWorkbookCellShift(edit)) {
    validateWorkbookCellShift(edit);
    return;
  }
  if (isWorkbookAxisSplice(edit)) {
    validateWorkbookAxisSplice(edit);
    return;
  }
  if (isWorkbookAxisMove(edit)) {
    validateWorkbookAxisMove(edit);
    return;
  }
  validateWorkbookRange(edit);
  const { axis, purpose } = edit;
  if (axis !== undefined && (axis !== "column" || purpose !== undefined)
    || purpose !== undefined && purpose !== "deduplicate" || ["kind", "index", "count"].some(key => Object.hasOwn(edit, key))) {
    throw new WorkbookError("invalid-input", "A range order must specify a valid sort or row compaction.");
  }
  const first = axis === "column" ? edit.startColumn : edit.startRow;
  const last = axis === "column" ? edit.endColumn : edit.endRow;
  if (!Array.isArray(edit.destinations) || edit.destinations.length !== last - first + 1
    || new Set(edit.destinations).size !== edit.destinations.length
    || edit.destinations.some(position => !Number.isInteger(position) || position < first || position > last)) {
    throw new WorkbookError("invalid-input", "A range order must place each record at a unique position.");
  }
}

/** @param edit - Validated edit. @param sheetId - Identity to assign to the detached copy. @returns Immutable edit. */
export function copyWorkbookPositionEdit(edit: WorkbookPositionEdit, sheetId = edit.sheetId): WorkbookPositionEdit {
  return Object.freeze({ ...edit, sheetId, ...(isWorkbookRangeOrder(edit) && { destinations: Object.freeze([...edit.destinations]) }),
    ...(isWorkbookAxisSplice(edit) && edit.copy && { copy: freezeWorkbookAxisCopy(edit.copy) }) });
}

/** @param edit - Published position change. @returns Movement to the previous coordinates. */
export function reverseWorkbookPositionEdit(edit: WorkbookPositionEdit): WorkbookPositionEdit {
  if (isWorkbookAxisSplice(edit)) {
    const { copy, ...splice } = edit;
    return Object.freeze({ ...splice, kind: edit.kind === "insert" ? "delete" : "insert" });
  }
  if (isWorkbookAxisMove(edit)) return Object.freeze({ ...edit, index: edit.destination, destination: edit.index });
  if (isWorkbookCellShift(edit)) {
    const inverse = { down: "up", right: "left", up: "down", left: "right" } as const;
    return Object.freeze({ ...edit, direction: inverse[edit.direction] });
  }
  const first = edit.axis === "column" ? edit.startColumn : edit.startRow;
  const destinations = new Array<number>(edit.destinations.length);
  edit.destinations.forEach((destination, index) => { destinations[destination - first] = first + index; });
  return Object.freeze({ ...edit, destinations: Object.freeze(destinations) });
}

/** @param address - Prior position. @param edit - Affected positions. @returns Surviving address or null when removed. */
export function mapWorkbookPosition(address: WorkbookAddress, edit: WorkbookPositionEdit): WorkbookAddress | null {
  if (isWorkbookAxisSplice(edit)) return mapWorkbookAddress(address, edit);
  if (isWorkbookAxisMove(edit)) return mapWorkbookMovedAddress(address, edit);
  if (isWorkbookCellShift(edit)) return mapWorkbookShiftAddress(address, edit);
  const { sheetId, row, column } = address;
  if (sheetId !== edit.sheetId || row < edit.startRow || row > edit.endRow || column < edit.startColumn || column > edit.endColumn) return address;
  const across = edit.axis === "column";
  const before = across ? column : row;
  const after = edit.destinations[before - (across ? edit.startColumn : edit.startRow)];
  if (after === undefined || after === before) return address;
  return across ? { ...address, column: after } : { ...address, row: after };
}
