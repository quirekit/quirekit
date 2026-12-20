import type { WorkbookTablePlan } from "../../../data/assembly/types";
import { prepareWorkbookAdvancedFilterCopy } from "../../../data/assembly/filter/advanced";
import { planWorkbookTableAssembly } from "../../../data/assembly/plan";
import type { WorkbookCommandContext } from "../../../commands/types";
import { workbookFilterVisibilityChanged } from "../../../data/filter/index";
import { copyWorkbookSortState, sameWorkbookSortRange, workbookFilterSortBody } from "../../../data/sort/state";
import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import { mapWorksheetOrderStyles } from "../../../structure/appearance";
import { prepareWorkbookAxisSplice } from "../../structure/axis";
import { applyWorkbookTableAssembly } from "../../structure/assembly/apply";
import { createWorkbookDraftTableReader } from "../../structure/assembly/reader";
import { applyWorkbookCleanup } from "../../structure/data/cleanup";
import { writeWorkbookDuplicateReport } from "../../structure/data/duplicate-report";
import { sortWorkbookDraft } from "../../structure/data/sort";
import { assertWorkbookColumnSort, workbookSortBody } from "../../structure/tables";
import { applyWorkbookDraftAxisSplice } from "./axes";
import { WorkbookMergeCalculationRequired } from "../calculation";
import type { ApplyWorkbookDraftCalculation, WorkbookDraftModel, WorkbookDraftScope, WorkbookRangeDraft } from "../types";

/**
 * Runs data operations against the overlay and defers writes that require calculated criteria.
 * @param model - Candidate for the edit.
 * @param scope - Current visibility and formula relocation operations.
 * @param range - Checked worksheet and destination.
 * @param applyCalculated - Completes the operation against the formula checkpoint.
 * @returns Data operations for the range.
 */
export function createWorkbookDataDraftCommands(
  model: WorkbookDraftModel, scope: WorkbookDraftScope, range: WorkbookRangeDraft,
  applyCalculated: ApplyWorkbookDraftCalculation
): Pick<WorkbookCommandContext, "sort" | "filter" | "cleanup" | "assembleTable" | "setMergeAutoRefresh" | "writeDuplicateReport"> {
  const {
    source, flags, overlay, layout, structuredTables, sorts, filters, merges, conditional, formulaWrites, comments,
    positionEdits, cleanupEffects, extraScopes, mergeRecipes, pivots, worksheetChanges, tableAssemblyEffects, charts
  } = model;
  const { filteredRows, hiddenByLayout, rowHiddenByLayout, withoutFormulaWrites, filterTableRanges } = scope;
  const { target, sheetId, sheetName } = range;

  return {
    /** @param intent - Sort instructions or a saved sort to reapply. */
    sort(intent) {
      const action = "kind" in intent ? intent : { kind: "apply" as const, options: intent };
      const origin = overlay.worksheetList().find(sheet => sheet.id === sheetId)?.origin;
      const restriction = source.sortRestriction(origin?.sheetId ?? sheetId);
      if (restriction) throw new WorkbookError("command-unavailable", restriction);
      const sourceStyles = source.appearance();
      const appearance = layout.get(sheetId) ?? sourceStyles?.sheets.get(sheetId);
      const native = [...structuredTables.list()].filter(table => table.range.sheetId === sheetId);
      const saved = action.kind === "reapply" ? sorts.read(sheetId)?.[action.scope] : action.kind === "reapplyTable"
        ? native.find(table => table.id === action.tableId)?.sorts?.[action.scope] : undefined;
      if (action.kind !== "apply" && (!saved || !sameWorkbookSortRange(saved.range, target))) {
        throw new WorkbookError("invalid-input", "Use the entire data range of the saved sort and its original owner.");
      }
      const tableIds = new Set(native.map(table => table.id));
      const tables = [...(appearance?.tables?.filter(table => !table.id || !tableIds.has(table.id)) ?? []), ...native];
      const options = action.kind === "apply" ? action.options : { ...saved!, header: false };
      const filtered = filters.read(sheetId);
      const body = options.axis === "column" ? target : workbookSortBody(target, options.header, tables);
      if (options.axis === "column") assertWorkbookColumnSort(body, tables, filtered?.columns.length || filtered?.advanced ? filtered.range : undefined);
      if (body.startRow > body.endRow) return;
      const state = saved ?? copyWorkbookSortState({ ...options, range: body });
      const managedTable = native.find(({ range }) => workbookRangesOverlap(range, body));
      const nativeTable = tables.some(({ range }) => workbookRangesOverlap(range, body));
      const filterBody = workbookFilterSortBody(filtered?.range);
      const usesFilter = options.axis !== "column" && !filtered?.advanced && filterBody && sameWorkbookSortRange(filterBody, body);
      const scope = "scope" in action ? action.scope : undefined;
      if (managedTable ? action.kind === "reapply" || scope === "worksheet" || (scope === "filter" && !managedTable.showFilter)
        : scope && (nativeTable || scope === "table" || scope === "filter" && !usesFilter)) {
        throw new WorkbookError("command-unavailable", "Use the saved sort's worksheet, table or filter owner for this data range.");
      }
      const axis = state.axis ?? "row";
      if (axis === "row" ? body.startRow === body.endRow : body.startColumn === body.endColumn) return;
      const visualKeys = state.keys.some(key => !("direction" in key));
      const styleBasis = visualKeys && sourceStyles && appearance ? { ...sourceStyles, sheets: new Map([[sheetId, appearance]]) } : sourceStyles;
      const hidden = axis === "row" ? new Set(filteredRows(sheetId)) : undefined;
      const order = withoutFormulaWrites(() => sortWorkbookDraft(overlay, source, state,
        index => !hidden?.has(index) && !hiddenByLayout(sheetId, axis, index), flags.inputsChanged,
        merges.intersects, styleBasis, visualKeys ? conditional.read(sheetId) : []));
      if (action.kind === "apply") {
        if (managedTable) structuredTables.saveSort(managedTable.id, scope === "filter" ? "filter" : "table", state);
        else if (!nativeTable) sorts.save(scope === "filter" || (!scope && usesFilter) ? "filter" : "worksheet", state, filtered?.range);
      }
      if (!order) return;
      formulaWrites.relocate(order);
      comments.relocate(order);
      if (appearance) layout.set(sheetId, mapWorksheetOrderStyles(appearance, order));
      positionEdits.push(order);
      flags.inputsChanged = true;
    },
    /** @param action - Filter operation. @param tableId - Owner when applying a native table filter. */
    filter(action, tableId) {
      const previous = tableId === undefined ? filters.read(sheetId) : undefined;
      const changed = tableId === undefined
        ? filters.apply(action, target, flags.inputsChanged, filterTableRanges(sheetId))
        : structuredTables.filter(tableId, target, action, flags.inputsChanged);
      /** @param updated - Whether the filter's criteria, scope or visibility changed. */
      function updateFilter(updated: boolean): void {
        if (updated && tableId === undefined) {
          const next = filters.read(sheetId);
          sorts.reconcileFilter(sheetId, next?.advanced ? undefined : next?.range, next?.followUsedRows ? "explicit" : undefined);
          flags.inputsChanged ||= workbookFilterVisibilityChanged(previous, next);
        }
        if (tableId !== undefined) flags.inputsChanged ||= updated;
      }
      if (typeof changed === "boolean") updateFilter(changed);
      else applyCalculated(changed, updateFilter);
    },
    /** @param action - Cleanup operation and rules for identifying affected inputs. */
    cleanup(action) {
      const appearance = layout.get(sheetId) ?? source.appearance()?.sheets.get(sheetId);
      const marks = action.kind === "highlightInvalidMobileNumbers" || action.kind === "highlightInvalidCitizenIds" || action.kind === "highlightDuplicateRows";
      const reader = marks && createWorkbookDraftTableReader(overlay, source, layout, filteredRows, hiddenByLayout, merges.overlapping, flags.inputsChanged);
      const plan = withoutFormulaWrites(() => applyWorkbookCleanup(overlay, source, target, action, row => rowHiddenByLayout(sheetId, row),
        filteredRows(sheetId), flags.inputsChanged, merges, reader ? address => reader.format(address)?.background ?? undefined : undefined, output => {
          const { splice, scope } = prepareWorkbookAxisSplice(output, "column", "insert", "before", overlay, source);
          applyWorkbookDraftAxisSplice(model, splice, scope, sheetName);
        }));
      if (!plan) return;
      cleanupEffects.push(plan.effect);
      for (const scope of plan.scopes) extraScopes.push(scope);
      if (plan.effect.collisions) flags.risk = "policy";
      if (plan.order) {
        formulaWrites.relocate(plan.order);
        comments.relocate(plan.order);
        if (appearance) layout.set(sheetId, mapWorksheetOrderStyles(appearance, plan.order));
        positionEdits.push(plan.order);
      }
      flags.inputsChanged ||= plan.changedInputs;
    },
    /** @param request - Report or table assembly to prepare. */
    assembleTable(request) {
      if (request.kind === "copyWorksheetTables") throw new WorkbookError("command-unavailable", "Independent worksheet copies are generated by the export host.");
      const action = request;
      // Only the formulas and spill values actually read by this report must be current.
      const staleResults = flags.inputsChanged || (action.kind === "createSummaryReport" && source.calculationPending());
      const reader = createWorkbookDraftTableReader(overlay, source, layout, filteredRows, hiddenByLayout, merges.overlapping,
        staleResults, action.kind === "exportFilterResults" || action.kind === "copyAdvancedFilterResults"
          || action.kind === "createSummaryReport" || action.kind === "createForecastReport" || action.kind === "extractUniqueValues",
        mergeRecipes.get, pivots.table);
      /** @param plan - Calculated or direct result with its exact write ranges. */
      function writeAssembly(plan: WorkbookTablePlan): void {
        const update = applyWorkbookTableAssembly(overlay, source, target, action, plan, reader, positionEdits, extraScopes, worksheetChanges);
        if (update.recipe) mergeRecipes.set(update.recipe);
        if (update.effect) tableAssemblyEffects.push(update.effect);
        if (action.kind === "showPivotDetails" && update.effect) structuredTables.edit(update.effect.targets[0]!, {}, flags.inputsChanged);
        for (const chart of update.charts ?? []) charts.edit(chart.anchor.sheetId, { kind: "create", value: chart });
        flags.inputsChanged ||= update.inputsChanged;
      }
      if (action.kind === "copyAdvancedFilterResults") applyCalculated(prepareWorkbookAdvancedFilterCopy(target, action.options, reader), writeAssembly);
      else {
        try { writeAssembly(planWorkbookTableAssembly(target, action, reader)); }
        catch (error) {
          if (flags.inputsChanged && (action.kind === "mergeTables" || action.kind === "remergeTables")
            && error instanceof WorkbookError && error.code === "calculation-unavailable") throw new WorkbookMergeCalculationRequired();
          throw error;
        }
      }
    },
    /** @param enabled - Whether subsequent source changes refresh the existing result. */
    setMergeAutoRefresh(enabled) {
      const recipe = mergeRecipes.get(sheetId);
      const cell = recipe?.output;
      if (!cell || target.startRow !== cell.startRow || target.startColumn !== cell.startColumn
        || target.endRow !== cell.startRow || target.endColumn !== cell.startColumn) {
        throw new WorkbookError("command-unavailable", "Select the first generated cell of a saved merge result.");
      }
      source.authorize([target]);
      extraScopes.push(target);
      if ((recipe.options.autoRefresh === true) !== enabled) mergeRecipes.set({ ...recipe, options: { ...recipe.options, autoRefresh: enabled } });
    },
    /** @param options - Sources and destination for the duplicate report. */
    writeDuplicateReport(options) {
      const { worksheet, chart } = writeWorkbookDuplicateReport(overlay, source, target, options, flags.inputsChanged, positionEdits, extraScopes);
      worksheetChanges.push(worksheet);
      if (chart) charts.edit(worksheet.sheetId, { kind: "create", value: chart });
      flags.inputsChanged = true;
    },
  };
}
