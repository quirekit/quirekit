import { reconcileWorkbookDashboardSources } from "../../structure/dashboard";
import type { WorkbookCommandContext } from "../../../commands/types";
import { copyWorkbookAutoFilter } from "../../../data/filter/index";
import { WorkbookError } from "../../../model/error";
import { emptyWorkbookDimensions } from "../../../presentation/dimensions/spans";
import { createWorkbookDrawingGroupCopy } from "../../../presentation/drawing/group/path";
import { sameWorkbookOutlineVisibility } from "../../../presentation/outline/model";
import { defaultWorkbookPrintLayout } from "../../../presentation/print/settings";
import { duplicateWorkbookNamedViews, editWorkbookNamedViews, workbookNamedViewOwners } from "../../../presentation/view/named/settings";
import { copyWorkbookWorksheetView, defaultWorkbookWorksheetView, patchWorkbookWorksheetView } from "../../../presentation/view/settings";
import { worksheetWriteRange } from "../../../structure/worksheets";
import { workbookDimensionScope } from "../../structure/layout/dimensions";
import { applyWorksheetToDraft } from "../../structure/worksheet";
import type { WorkbookDraftModel, WorkbookRangeDraft } from "../types";

/**
 * Coordinates worksheet lifecycle changes and their attached layout state.
 * @param model - Candidate for the edit.
 * @param range - Checked worksheet and destination.
 * @returns Worksheet and layout operations for the range.
 */
export function createWorkbookWorksheetDraftCommands(
  model: WorkbookDraftModel, range: WorkbookRangeDraft
): Pick<WorkbookCommandContext, "editWorksheet" | "setView" | "editNamedView" | "setPrintLayout" | "setDimension" | "editOutline"> {
  const {
    source, flags, overlay, positionEdits, extraScopes, layout, filters, sorts, views, dimensions, merges, validations,
    checkboxes, conditional, charts, pictures, shapes, pivots, comments, names, structuredTables, tracked, formulaWrites, mergeRecipes, worksheetChanges
  } = model;
  const { target, sheetId } = range;

  return {
    /** @param action - Worksheet directory change and any accompanying metadata. */
    editWorksheet(action) {
      const change = applyWorksheetToDraft(overlay, source, action, sheetId, positionEdits, extraScopes);
      if (!change) return;
      if (action.kind === "duplicate") {
        const appearance = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
        if (appearance) layout.set(change.sheetId, {
          ...appearance, merges: appearance.merges.map(range => ({ ...range, sheetId: change.sheetId }))
        });
        const activeFilter = filters.read(sheetId);
        if (activeFilter) filters.write(change.sheetId, copyWorkbookAutoFilter({
          ...activeFilter, range: { ...activeFilter.range, sheetId: change.sheetId },
          ...(activeFilter.advanced?.criteria && { advanced: { ...activeFilter.advanced,
            criteria: { ...activeFilter.advanced.criteria, sheetId: change.sheetId } } })
        }));
        sorts.duplicate(sheetId, change.sheetId, filters.read(change.sheetId)?.range);
        const view = views.read(sheetId);
        views.write(change.sheetId, copyWorkbookWorksheetView({ ...view, namedViews: duplicateWorkbookNamedViews(view.namedViews) }));
        dimensions.write(change.sheetId, dimensions.read(sheetId));
        merges.duplicate(sheetId, change.sheetId);
        validations.duplicate(sheetId, change.sheetId);
        checkboxes.duplicate(sheetId, change.sheetId);
        conditional.duplicate(sheetId, change.sheetId);
        charts.duplicate(sheetId, change.sheetId);
        const copyDrawingGroups = createWorkbookDrawingGroupCopy();
        pictures.duplicate(sheetId, change.sheetId, copyDrawingGroups);
        shapes.duplicate(sheetId, change.sheetId, copyDrawingGroups);
        pivots.duplicate(sheetId, change.sheetId);
        comments.duplicate(sheetId, change.sheetId);
        names.duplicateWorksheet(sheetId, change.sheetId);
      }
      if (action.kind === "delete") {
        filters.write(sheetId, null);
        sorts.write(sheetId, null);
        views.write(sheetId, defaultWorkbookWorksheetView);
        dimensions.write(sheetId, emptyWorkbookDimensions);
        merges.deleteWorksheet(sheetId);
        validations.remove(sheetId);
        checkboxes.remove(sheetId);
        conditional.remove(sheetId);
        tracked?.remove(sheetId);
        formulaWrites.remove(sheetId);
        charts.deleteWorksheet(sheetId);
        pictures.deleteWorksheet(sheetId);
        shapes.deleteWorksheet(sheetId);
        pivots.removeWorksheet(sheetId);
        comments.remove(sheetId);
        names.removeWorksheet(sheetId);
        mergeRecipes.removeWorksheet(sheetId);
        worksheetChanges.push(...reconcileWorkbookDashboardSources(overlay, source, { sheetId }, extraScopes));
      }
      if (action.kind === "delete" || action.kind === "rename") {
        const from = change.before!.name;
        const rewrite = action.kind === "rename" ? { kind: "rename" as const, from, to: action.name } : { kind: "delete" as const, from };
        validations.rewriteWorksheets(rewrite);
        conditional.rewriteFormulas(formula => source.rewriteWorksheetReferences(formula, rewrite));
        structuredTables.rewriteColumnFormulas(formula => source.rewriteWorksheetReferences(formula, rewrite));
      }
      worksheetChanges.push(change);
      if (action.kind !== "visibility" && action.kind !== "dashboard" && action.kind !== "tabColor") flags.inputsChanged = true;
    },
    /** @param patch - Worksheet view settings to update. */
    setView(patch) {
      if (patch.freeze) {
        const origin = overlay.worksheetList().find(sheet => sheet.id === sheetId)?.origin;
        const restriction = source.freezeRestriction(origin?.sheetId ?? sheetId);
        if (restriction) throw new WorkbookError("command-unavailable", restriction);
      }
      const scope = worksheetWriteRange(sheetId);
      source.authorize([scope]);
      if (views.write(sheetId, patchWorkbookWorksheetView(views.read(sheetId), patch))) extraScopes.push(scope);
    },
    /** @param action - Change to one workbook-owned filter definition. */
    editNamedView(action) {
      const scope = worksheetWriteRange(sheetId);
      source.authorize([scope]);
      const before = views.read(sheetId);
      const owners = workbookNamedViewOwners(sheetId, filters.read(sheetId), structuredTables.list());
      const namedViews = editWorkbookNamedViews(before.namedViews ?? [], action, owners);
      if (views.write(sheetId, copyWorkbookWorksheetView({ ...before, namedViews }))) extraScopes.push(scope);
    },
    /** @param patch - Changes to print settings, or null to reset them. */
    setPrintLayout(patch) {
      const origin = overlay.worksheetList().find(sheet => sheet.id === sheetId)?.origin;
      const restriction = source.printLayoutRestriction(origin?.sheetId ?? sheetId);
      if (restriction) throw new WorkbookError("command-unavailable", restriction);
      const scope = worksheetWriteRange(sheetId);
      source.authorize([scope]);
      const before = views.read(sheetId);
      const previous = before.printLayout ?? defaultWorkbookPrintLayout;
      const printLayout = patch === null ? undefined : {
        ...previous, ...patch, ...(patch.margins && { margins: { ...previous.margins, ...patch.margins } })
      };
      if (views.write(sheetId, copyWorkbookWorksheetView({ ...before, printLayout }))) extraScopes.push(scope);
    },
    /** @param axis - Rows or columns to update. @param patch - New axis properties. */
    setDimension(axis, patch) {
      const scope = workbookDimensionScope(target, axis);
      source.authorize([scope]);
      if (!dimensions.patch(target, axis, patch)) return;
      extraScopes.push(scope);
      flags.inputsChanged ||= axis === "row" && patch.hidden !== undefined;
    },
    /** @param axis - Axis owning the outline. @param action - Outline operation. */
    editOutline(axis, action) {
      const before = dimensions.read(sheetId).outline?.row;
      for (const scope of dimensions.outline(target, axis, action, source.authorize)) extraScopes.push(scope);
      flags.inputsChanged ||= !sameWorkbookOutlineVisibility(before, dimensions.read(sheetId).outline?.row);
    },
  };
}
