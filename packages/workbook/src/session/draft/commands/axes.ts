import { assertWorkbookDashboardShiftAllowed, reconcileWorkbookDashboardSources } from "../../structure/dashboard";
import type { WorkbookCommandContext } from "../../../commands/types";
import { relocateWorkbookAutoFilter } from "../../../data/filter/index";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import { workbookDrawingAxisMove } from "../../../presentation/drawing/move";
import { relocateWorkbookWorksheetView } from "../../../presentation/view/settings";
import { assertAxisAppearanceFits, mapWorksheetAppearance, mapWorksheetMovedAppearance } from "../../../structure/appearance";
import { installWorkbookAxisCopyLayout } from "../../../structure/copy/appearance";
import { WorkbookAxisMoveConfirmationRequired, workbookAxisMoveReplacement } from "../../../structure/move";
import type { WorkbookAxisSplice } from "../../../structure/types";
import { applyWorkbookCellMovement, prepareWorkbookAxisMove, prepareWorkbookAxisSplice } from "../../structure/axis";
import { workbookAxisCopiedConditional, workbookAxisCopiedDimensions, workbookAxisCopiedMerges, workbookAxisCopiedValidations,
  workbookAxisCopyRuleFormula } from "../../structure/copy/attachments";
import { captureWorkbookAxisCopyCells, prepareWorkbookAxisCopy, workbookAxisCopyAddress, workbookAxisCopyIntersection,
  workbookAxisCopyRange, writeWorkbookAxisCopiedCells } from "../../structure/copy/plan";
import { assertWorkbookAxisMoveLayout } from "../../structure/layout/move";
import { applyWorkbookDraftCellShift } from "./cell-shift";
import type { WorkbookDraftModel, WorkbookDraftScope, WorkbookRangeDraft } from "../types";

/** @param model - Candidate for the edit. @param splice - Authorized worksheet insertion or deletion. @param scope - Its complete write tail.
 * @param sheetName - Destination's current name for rewriting references. */
export function applyWorkbookDraftAxisSplice(model: WorkbookDraftModel, splice: WorkbookAxisSplice, scope: WorkbookRange, sheetName: string): void {
  const {
    source, flags, pivots, comments, layout, dimensions, merges, validations, checkboxes, conditional, tracked,
    formulaWrites, overlay, extraScopes, filters, sorts, views, charts, pictures, shapes, names, mergeRecipes,
    worksheetChanges, positionEdits, structuredTables
  } = model;
  const { sheetId } = splice;
  pivots.relocate(splice);
  comments.relocate(splice);
  const appearance = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
  assertAxisAppearanceFits(appearance, splice);
  dimensions.relocate(splice);
  merges.relocate(splice);
  validations.relocate(splice);
  checkboxes.relocate(splice);
  conditional.relocate(splice);
  tracked?.relocate(splice);
  formulaWrites.relocate(splice);
  const writes = applyWorkbookCellMovement(overlay, splice, [scope], sheetName, source);
  structuredTables.relocateColumnFormulas(splice, sheetName);
  extraScopes.push(scope, ...writes);
  if (appearance) layout.set(sheetId, mapWorksheetAppearance(appearance, splice));
  else if (splice.copy?.layout) layout.set(sheetId, installWorkbookAxisCopyLayout(undefined, splice.copy.layout));
  const activeFilter = filters.read(sheetId);
  if (activeFilter) filters.write(sheetId, relocateWorkbookAutoFilter(activeFilter, splice));
  sorts.relocate(splice, filters.read(sheetId)?.range);
  views.write(sheetId, relocateWorkbookWorksheetView(views.read(sheetId), splice));
  charts.relocate(splice);
  pictures.relocate(splice);
  shapes.relocate(splice);
  names.relocate(splice);
  mergeRecipes.relocate(splice);
  worksheetChanges.push(...reconcileWorkbookDashboardSources(overlay, source, splice, extraScopes));
  positionEdits.push(splice);
  flags.inputsChanged = true;
}

/**
 * Binds row and column operations to their checked source or destination.
 * @param model - Candidate for the edit.
 * @param scope - Formula relocation operation.
 * @param range - Checked worksheet and destination.
 * @returns Axis and cell-shift operations for this range.
 */
export function createWorkbookAxisDraftCommands(
  model: WorkbookDraftModel, scope: WorkbookDraftScope, range: WorkbookRangeDraft
): Pick<WorkbookCommandContext, "spliceAxis" | "insertCopiedAxis" | "moveAxis" | "shiftCells"> {
  const {
    source, flags, overlay, layout, merges, dimensions, validations, names, conditional, checkboxes, comments,
    filters, pivots, charts, pictures, shapes, sorts, tracked, formulaWrites, extraScopes, mergeRecipes, positionEdits, structuredTables
  } = model;
  const { withoutFormulaWrites } = scope;
  const { target, sheetId, sheetName } = range;

  return {
    /** @param axis - Bands to insert or delete. @param kind - Change to apply. @param position - Insertion edge. */
    spliceAxis(axis, kind, position) {
      const { splice, scope } = prepareWorkbookAxisSplice(target, axis, kind, position, overlay, source);
      applyWorkbookDraftAxisSplice(model, splice, scope, sheetName);
    },
    /** @param axis - Bands to insert. @param from - Source to capture before inserting them. */
    insertCopiedAxis(axis, from) {
      const plan = prepareWorkbookAxisCopy(target, axis, from, overlay, source, layout);
      const sourceSheet = plan.source.sheetId;
      // Capture source attachments before the insertion can split rules or shift the original positions.
      const copiedMerges = workbookAxisCopiedMerges(plan, merges.overlapping(plan.source), merges.overlapping(plan.scope), source);
      const copiedSizes = workbookAxisCopiedDimensions(plan, dimensions.read(sourceSheet));
      const copyRule = workbookAxisCopyRuleFormula(plan, source, overlay.sheetName(sourceSheet), sheetName);
      const copiedValidations = workbookAxisCopiedValidations(plan, validations.read(sourceSheet), copyRule, names.read());
      const copiedConditional = workbookAxisCopiedConditional(plan, conditional.read(sourceSheet), copyRule);
      const copiedCheckboxes = checkboxes.read(sourceSheet).flatMap(range => {
        const part = workbookAxisCopyIntersection(range, plan);
        return part ? [workbookAxisCopyRange(part, plan)] : [];
      });
      const copiedComments = comments.contained(plan.source);
      const cells = captureWorkbookAxisCopyCells(plan, overlay);
      applyWorkbookDraftAxisSplice(model, plan.splice, plan.scope, sheetName);

      // Existing formulas moved with the grid; only the new copy is authored at its destination.
      flags.authored = flags.formulaAuthored = true;
      writeWorkbookAxisCopiedCells(plan, cells, overlay, source.translate);
      merges.appendCopies(sheetId, copiedMerges);
      dimensions.appendCopies(sheetId, axis, copiedSizes);
      validations.appendCopies(sheetId, copiedValidations);
      conditional.appendCopies(sheetId, copiedConditional);
      checkboxes.appendCopies(sheetId, copiedCheckboxes);
      for (const thread of copiedComments) comments.copyThread(thread, workbookAxisCopyAddress(thread.cell, plan),
        thread.range && workbookAxisCopyRange(thread.range, plan));
    },
    /** @param axis - Bands to move. @param destination - First destination index. @param replace - Whether to replace existing state. */
    moveAxis(axis, destination, replace) {
      const plan = prepareWorkbookAxisMove(target, axis, destination, overlay, source);
      if (!plan) return;
      const { move, scopes } = plan;
      const filter = filters.read(sheetId);
      if (filter && scopes.some(scope => workbookRangesOverlap(filter.range, scope)
        || filter.advanced?.criteria && workbookRangesOverlap(filter.advanced.criteria, scope))) {
        throw new WorkbookError("command-unavailable", "移动的行列涉及筛选区域，请调整范围或关闭筛选。");
      }
      for (const scope of scopes) {
        assertWorkbookDashboardShiftAllowed(overlay.worksheetList(), scope, "移动行列");
      }
      const appearance = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
      const beforeDimensions = dimensions.read(sheetId);
      const replacement = workbookAxisMoveReplacement(move)!;
      assertWorkbookAxisMoveLayout(move, scopes, beforeDimensions, appearance, replacement, replace);
      if (!replace && (checkboxes.read(sheetId).some(range => workbookRangesOverlap(range, replacement))
        || validations.read(sheetId).some(rule => workbookRangesOverlap(rule.range, replacement))
        || conditional.read(sheetId).some(rule => rule.ranges.some(range => workbookRangesOverlap(range, replacement))))) {
        throw new WorkbookAxisMoveConfirmationRequired("移动会替换目标范围内的单元格规则。请确认后再移动。");
      }
      const drawingMove = workbookDrawingAxisMove(move, appearance, beforeDimensions);
      pivots.move(drawingMove, scopes);
      charts.relocate(drawingMove, replace);
      merges.move(move, replace);
      comments.relocate(move, replace);
      validations.move(move, replace);
      checkboxes.move(move);
      conditional.move(move, replace);
      dimensions.move(move);
      names.move(move, replace);
      sorts.relocate(move, filter?.range);
      tracked?.relocate(move);
      formulaWrites.relocate(move);
      const writes = withoutFormulaWrites(() => applyWorkbookCellMovement(overlay, move, scopes, sheetName, source, replace));
      structuredTables.relocateColumnFormulas(move, sheetName, replace);
      extraScopes.push(...scopes, ...writes);
      if (appearance) layout.set(sheetId, mapWorksheetMovedAppearance(appearance, move));
      pictures.relocate(drawingMove);
      shapes.move(drawingMove, appearance, beforeDimensions);
      mergeRecipes.relocate(move);
      positionEdits.push(move);
      flags.inputsChanged = true;
    },
    /** @param direction - Where existing cells move. */
    shiftCells(direction) {
      applyWorkbookDraftCellShift(model, target, direction);
    },
  };
}
