import { rewriteWorkbookTableLaneFormula } from "../../formula/tables/syntax";
import { copyWorkbookCell } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { workbookRangeContains } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { sameWorkbookHyperlink } from "../../presentation/hyperlink/model";
import { mapWorkbookShiftReference, validateWorkbookCellShift, workbookCellShiftWriteRange } from "../../structure/cell-shift";
import { mapWorkbookRange, validateWorkbookAxisSplice, workbookAxisWriteRange } from "../../structure/map";
import { mapWorkbookMovedReference, validateWorkbookAxisMove, WorkbookAxisMoveConfirmationRequired, workbookAxisMoveRanges,
  workbookRangeAxisSpan } from "../../structure/move";
import { isWorkbookAxisMove, isWorkbookAxisSplice, isWorkbookCellShift, mapWorkbookPosition } from "../../structure/positions";
import type { WorkbookAxisMove, WorkbookAxisSplice, WorkbookCellShift } from "../../structure/types";
import { draftCellKey, type createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftCell, WorkbookDraftSource } from "../types";

/** @param target - The selected axis interval. @param axis - Axis being edited. @param kind - Insert or delete.
 * @param position - Which edge to insert at. @param overlay - Current worksheet directory.
 * @param source - Structural restrictions and write permission. @param count - Source length for an insertion of copied positions.
 * @returns A validated axis change and its checked write rectangle. */
export function prepareWorkbookAxisSplice(
  target: WorkbookRange, axis: WorkbookAxisSplice["axis"], kind: WorkbookAxisSplice["kind"], position: "before" | "after",
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, count?: number
) {
  const { sheetId, startRow, endRow, startColumn, endColumn } = target;
  assertWorkbookMovementAllowed(sheetId, overlay, source.axisRestriction);
  const first = axis === "row" ? startRow : startColumn;
  const last = axis === "row" ? endRow : endColumn;
  const index = kind === "insert" && position === "after" ? last + 1 : first;
  const splice = Object.freeze({ sheetId, axis, kind, index, count: count ?? last - first + 1 });
  validateWorkbookAxisSplice(splice);
  const scope = Object.freeze(workbookAxisWriteRange(splice));
  source.authorize([scope]);
  return { splice, scope };
}

/** @param target - Selected rectangle. @param direction - Movement chosen by the caller. @param overlay - Worksheet directory.
 * @param source - Structural compatibility and write permission. @returns Validated regional edit and authorized write strip. */
export function prepareWorkbookCellShift(target: WorkbookRange, direction: WorkbookCellShift["direction"],
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource) {
  assertWorkbookMovementAllowed(target.sheetId, overlay, source.cellShiftRestriction);
  const shift = Object.freeze({ ...target, direction });
  validateWorkbookCellShift(shift);
  const scope = Object.freeze(workbookCellShiftWriteRange(shift));
  source.authorize([scope]);
  return { shift, scope };
}

/** @param target - User-specified source lane or selection. @param axis - Row or column direction.
 * @param destination - Zero-based output start. @param overlay - Current worksheets. @param source - File and permission authority.
 * @returns The authorized whole-band geometry, or undefined when it stays in place. */
export function prepareWorkbookAxisMove(target: WorkbookRange, axis: WorkbookAxisMove["axis"], destination: number,
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource) {
  const { sheetId } = target;
  const { first, last } = workbookRangeAxisSpan(target, axis);
  if (first === destination) return;
  assertWorkbookMovementAllowed(sheetId, overlay, source.cellShiftRestriction);
  const move: WorkbookAxisMove = Object.freeze({ sheetId, axis, kind: "move", index: first, count: last - first + 1, destination });
  validateWorkbookAxisMove(move);
  const scopes = workbookAxisMoveRanges(move);
  source.authorize(scopes);
  return { move, scopes };
}

/** @param sheetId - Target worksheet. @param overlay - Current worksheet origins. @param readRestriction - Host compatibility for the operation. */
function assertWorkbookMovementAllowed(sheetId: string, overlay: ReturnType<typeof createWorkbookOverlay>, readRestriction: (id: string) => string | undefined): void {
  const origin = overlay.worksheetList().find(sheet => sheet.id === sheetId)?.origin;
  const restriction = readRestriction(sheetId) ?? (origin && readRestriction(origin.sheetId));
  if (restriction) throw new WorkbookError("command-unavailable", restriction);
}

/** @param overlay - Current draft after earlier commands. @param edit - Whole-axis edit or lane shift.
 * @param scopes - Authorized write strips. @param editedName - Name of the affected worksheet.
 * @param source - Formula port. @param replace - Whether an axis move may invalidate references or replace inputs.
 * @returns Additional writes that must be authorized before publication. */
export function applyWorkbookCellMovement(
  overlay: ReturnType<typeof createWorkbookOverlay>, edit: WorkbookAxisSplice | WorkbookCellShift | WorkbookAxisMove, scopes: readonly WorkbookRange[],
  editedName: string, source: WorkbookDraftSource, replace = false
): WorkbookRange[] {
  const inserting = isWorkbookAxisSplice(edit) ? edit.kind === "insert" : isWorkbookCellShift(edit) && (edit.direction === "down" || edit.direction === "right");
  const confirmReplacement = isWorkbookAxisMove(edit) && !replace;
  const externalWrites: WorkbookRange[] = [];
  for (const { id, name, entries } of overlay.worksheets()) {
    const updates = new Map<number, WorkbookDraftCell>();
    const removed = new Map<number, WorkbookDraftCell>();
    const rewritten = new Map<string, string>();
    for (const [key, cell] of entries) {
      const address = id !== edit.sheetId ? cell.address : mapWorkbookPosition(cell.address, edit);
      if (!address && inserting) {
        throw new WorkbookError("resource-limit", "This insertion would push existing cells outside the worksheet.");
      }
      if (!address && confirmReplacement) throw new WorkbookAxisMoveConfirmationRequired();
      if (address !== cell.address) removed.set(key, { address: cell.address, input: null, format: null, hyperlink: null });
      if (!address) continue;
      let { input } = cell;
      if (input?.kind === "formula") {
        const { formula } = input;
        let next = rewritten.get(formula);
        if (next === undefined) {
          next = rewriteWorkbookMovementFormula(source, edit, formula, name, editedName, replace);
          rewritten.set(formula, next);
        }
        if (next !== formula) input = copyWorkbookCell({ kind: "formula", formula: next });
      }
      let { hyperlink } = cell;
      if (hyperlink?.target.kind === "worksheet" && hyperlink.target.range.sheetId === edit.sheetId) {
        const target = hyperlink.target.range;
        const range = isWorkbookAxisMove(edit) ? mapWorkbookMovedReference(target, edit)
          : isWorkbookCellShift(edit) ? mapWorkbookShiftReference(target, edit) : mapWorkbookRange(target, edit);
        if (!range && confirmReplacement) throw new WorkbookAxisMoveConfirmationRequired("移动会使指向目标的超链接失效。请确认后再移动。");
        if (range !== target) hyperlink = range && Object.freeze({
          ...hyperlink, target: Object.freeze({ kind: "worksheet" as const, range: Object.freeze(range) })
        });
      }
      if (address !== cell.address || input !== cell.input || !sameWorkbookHyperlink(hyperlink, cell.hyperlink)) {
        updates.set(draftCellKey(address), { address, input, format: cell.format, hyperlink });
        if (address === cell.address) {
          const { sheetId, row, column } = address;
          const point = { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column };
          if (!scopes.some(scope => workbookRangeContains(scope, point))) externalWrites.push(Object.freeze(point));
        }
      }
    }
    // Compute every destination from the same source positions before clearing any of them.
    for (const [key, cell] of removed) if (!updates.has(key)) overlay.set(cell);
    for (const cell of updates.values()) overlay.set(cell);
  }
  return externalWrites;
}

/** @param before - Original formula. @param after - Formula with mapped references. @returns Whether a reference was lost. */
function addsBrokenReference(before: string, after: string): boolean {
  return before !== after && (after.match(/#REF!/gu)?.length ?? 0) > (before.match(/#REF!/gu)?.length ?? 0);
}

/** @param source - Formula host for this draft. @param edit - Structural coordinate change. @param formula - Original input.
 * @param ownerName - Formula's worksheet. @param editedName - Worksheet whose positions changed.
 * @param replace - Whether a move can invalidate destination references. @returns Its updated references. */
export function rewriteWorkbookMovementFormula(source: Pick<WorkbookDraftSource, "rewriteAxisReferences" | "rewriteAxisMoveReferences" | "rewriteCellShiftReferences">,
  edit: WorkbookAxisSplice | WorkbookCellShift | WorkbookAxisMove, formula: string, ownerName: string, editedName: string, replace = false): string {
  if (isWorkbookAxisMove(edit)) {
    const next = source.rewriteAxisMoveReferences({ formula, ownerName, editedName, move: edit });
    if (!replace && addsBrokenReference(formula, next)) {
      throw new WorkbookAxisMoveConfirmationRequired("移动会使指向旧目标的公式引用失效。请确认后再移动。");
    }
    return next;
  }
  if (isWorkbookCellShift(edit)) {
    if (edit.totalsTableId === undefined) return source.rewriteCellShiftReferences({ formula, ownerName, editedName, shift: edit });
    return rewriteWorkbookTableLaneFormula(formula, input => source.rewriteCellShiftReferences({ formula: input, ownerName, editedName, shift: edit }));
  }
  return source.rewriteAxisReferences({ formula, ownerName, editedName, splice: edit });
}
