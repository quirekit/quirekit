import type { WorkbookCommandContext } from "../../../commands/types";
import { WorkbookError } from "../../../model/error";
import { workbookRangeSize, workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookCellShift } from "../../../structure/types";
import { workbookCheckboxUsedRows } from "../../structure/checkbox/inputs";
import { applyWorkbookDrawingGroup } from "../../structure/drawing/group";
import { applyWorkbookDrawingLayers } from "../../structure/drawing/layers";
import { applyWorkbookDrawingTransfer } from "../../structure/drawing/transfer";
import { applyWorksheetToDraft } from "../../structure/worksheet";
import { applyWorkbookDraftCellShift } from "./cell-shift";
import type { WorkbookDraftModel, WorkbookDraftScope, WorkbookRangeDraft } from "../types";

/**
 * Binds edits to the rules, drawings and structured objects attached to the destination.
 * @param model - Candidate for the edit.
 * @param scope - Current grid and formula relocation operations.
 * @param range - Checked worksheet and destination.
 * @returns Attachment operations for the range.
 */
export function createWorkbookAttachmentDraftCommands(
  model: WorkbookDraftModel, scope: WorkbookDraftScope, range: WorkbookRangeDraft
): Pick<WorkbookCommandContext, "setDataValidation" | "setCheckboxes" | "toggleCheckboxes" | "editConditionalFormat" | "editChart" | "editPicture" | "editShape" | "transferDrawings" | "reorderDrawings" | "editDrawingGroup" | "editComment" | "editStructuredTable" | "editStructuredTableTotals" | "editStructuredTableCalculatedColumns" | "convertStructuredTable" | "editPivotTable" | "editMerge"> {
  const {
    source, flags, validations, names, checkboxes, overlay, conditional, charts, pictures, shapes, comments,
    pivots, merges, structuredTables, layout, positionEdits, extraScopes, worksheetChanges
  } = model;
  const { checkboxInputs, withoutFormulaWrites } = scope;
  const { target, sheetId, inputs } = range;

  /** @param area - Target cells at the table boundary. @param direction - Direction of movement. @param tableId - Totals owner. */
  function applyCellShift(area: WorkbookRange, direction: WorkbookCellShift["direction"], tableId?: string): void {
    applyWorkbookDraftCellShift(model, area, direction, tableId);
  }

  return {
    /** @param definition - Rule to write or clear. @param applyToMatching - Whether matching rules share the edit. */
    setDataValidation(definition, applyToMatching) { validations.set(target, definition, names.read(), applyToMatching); },
    /** @param enabled - Whether cells use a checkbox. @param initialize - Which cells get an initial value. */
    setCheckboxes(enabled, initialize) {
      checkboxes.set(target, enabled);
      const area = initialize === "usedRows" ? workbookCheckboxUsedRows(target, overlay.inputsInRange) : initialize ? target : undefined;
      if (!area) return;
      flags.checkboxInitializationCells += workbookRangeSize(area);
      if (flags.checkboxInitializationCells > workbookTransactionCellLimit) {
        throw new WorkbookError("resource-limit", `一次最多初始化 ${workbookTransactionCellLimit} 格复选框。请缩小范围或提高开始行。`);
      }
      checkboxInputs(area, inputs, initialize);
    },
    /** @param includeBlank - Whether the toggle also applies to blank cells. */
    toggleCheckboxes(includeBlank) { checkboxInputs(target, inputs, false, includeBlank); },
    /** @param action - Conditional rule operation. */
    editConditionalFormat(action) { conditional.edit(sheetId, action); },
    /** @param action - Chart operation. */
    editChart(action) { charts.edit(sheetId, action); },
    /** @param action - Floating picture operation. */
    editPicture(action) { pictures.edit(sheetId, action); },
    /** @param action - Floating shape operation. */
    editShape(action) { shapes.edit(sheetId, action); },
    /** @param transfer - Drawing clipboard or explicit workbook transfer. */
    transferDrawings(transfer) { applyWorkbookDrawingTransfer(model, target, transfer); },
    /** @param edit - Layer change limited to the exact drawing frames it affects. */
    reorderDrawings(edit) { applyWorkbookDrawingLayers(model, sheetId, edit); },
    /** @param edit - Membership change scoped to the affected drawings. */
    editDrawingGroup(edit) { applyWorkbookDrawingGroup(model, sheetId, edit); },
    /** @param action - Comment thread operation. */
    editComment(action) { comments.edit(target, action); },
    /** @param options - Table fields to update. */
    editStructuredTable(options) {
      pivots.assertRangeWritable(target);
      if (merges.intersects(target)) throw new WorkbookError("command-unavailable", "请先取消表格范围中的合并单元格。");
      if (structuredTables.edit(target, options, flags.inputsChanged)) flags.inputsChanged = true;
    },
    /** @param options - Totals row settings and calculations. */
    editStructuredTableTotals(options) {
      if (structuredTables.totals(target, options, applyCellShift)) flags.inputsChanged = true;
    },
    /** @param options - Settings for the native table's calculated columns. */
    editStructuredTableCalculatedColumns(options) {
      if (structuredTables.editCalculatedColumns(target, options)) flags.inputsChanged = true;
    },
    /** @param id - Identity of the table to convert to a range. */
    convertStructuredTable(id) {
      const sourceAppearance = source.appearance();
      const appearance = layout.size ? { ...sourceAppearance, styles: sourceAppearance?.styles ?? [],
        sheets: new Map([...sourceAppearance?.sheets ?? [], ...layout]) } : sourceAppearance;
      const rewrite = withoutFormulaWrites(() => structuredTables.convert(target, id, appearance));
      conditional.rewriteFormulas(rewrite);
      validations.rewriteFormulas(rewrite);
      flags.inputsChanged = true;
    },
    /** @param action - Pivot definition or drill configuration to apply. */
    editPivotTable(action) {
      let location = target;
      if (action.kind === "put" && action.newSheet) {
        const sheet = applyWorksheetToDraft(overlay, source,
          { kind: "insert", name: action.newSheet.name, newSheetId: action.newSheet.id }, sheetId, positionEdits, extraScopes);
        if (!sheet) throw new WorkbookError("command-unavailable", "无法添加数据透视表的工作表。");
        worksheetChanges.push(sheet);
        location = { sheetId: sheet.sheetId, startRow: 0, startColumn: 0, endRow: 0, endColumn: 0 };
      }
      flags.writingPivot = true;
      try { if (pivots.edit(location, action, flags.inputsChanged)) flags.inputsChanged = true; }
      finally { flags.writingPivot = false; }
    },
    /** @param action - Merge operation for the range. */
    editMerge(action) {
      pivots.assertRangeWritable(target);
      if (merges.edit(target, action, flags.inputsChanged)) flags.inputsChanged = true;
    }
  };
}
