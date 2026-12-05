import { Check } from "typebox/value";
import { completeWorkbookFormulaPlan } from "../../formula/predicate";
import { WorkbookError } from "../../model/error";
import { parseWorkbookRange, validateWorkbookRange, workbookRangesOverlap, workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { alignWorkbookTables } from "./align";
import { prepareWorkbookAdvancedFilterCopy } from "./filter/advanced";
import { planWorkbookFilterExport } from "./filter/report";
import { planWorkbookUniqueValues } from "./filter/unique-values";
import { planWorkbookForecastReport } from "./forecast/report";
import { countWorkbookMergeCollisions, refreshWorkbookMergeOptions, reviewWorkbookMergeRefresh } from "./merge/refresh";
import { createWorkbookTableNames } from "./names";
import { workbookTableOutput as output } from "./output";
import { planWorkbookPivotDetails } from "./pivot-details";
import { readWorkbookTable } from "./read";
import { matchWorkbookReconciliation } from "./reconciliation/match";
import { readWorkbookReconciliation } from "./reconciliation/read";
import { buildReconciliationReport } from "./reconciliation/report";
import { captureWorkbookReconciliationRule, reuseWorkbookReconciliationRule } from "./reconciliation/rule";
import { workbookTableAssemblyActionSchema } from "./schema";
import { partitionWorkbookTable } from "./split";
import { planWorkbookSummaryReport } from "./summary/report";
import type { WorkbookTableAssemblyAction, WorkbookTablePlan, WorkbookTableReader } from "./types";
import type { WorkbookReconciliationOptions } from "./reconciliation/types";

/** @param primary - Exact command target. @param ledger - Secondary data rectangle.
 * @param options - Explicit column mappings. @param reader - Current workbook state.
 * @returns A complete report and the same preview used by interactive and AI commands. */
function reconcile(primary: WorkbookRange, ledger: WorkbookRange, options: WorkbookReconciliationOptions,
  reader: WorkbookTableReader): WorkbookTablePlan {
  const { headers = 1, decimals = 2, includeHidden = true, currencies } = options;
  const base = readWorkbookReconciliation(primary, {
    key: options.primaryKey, amount: options.primaryAmount, currency: currencies?.primary
  }, headers, decimals, includeHidden, reader);
  const flows = readWorkbookReconciliation(ledger, {
    key: options.ledgerKey, amount: options.ledgerAmount, id: options.ledgerId, currency: currencies?.ledger
  }, headers, decimals, includeHidden, reader);
  const dataRows = base.records.length + flows.records.length;
  if (!dataRows) throw new WorkbookError("invalid-input", "No eligible rows were found in the two reconciliation ranges.");
  const matches = matchWorkbookReconciliation(base.records, flows.records, decimals);
  const allocate = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name));
  const name = allocate(options.name ?? "对账结果"), detailName = allocate(options.detailName ?? "对账流水");
  const [main, detail] = buildReconciliationReport(base.records, matches, detailName, decimals, reader);
  if (main.rows.length * main.columns + detail.rows.length * detail.columns > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "The reconciliation report exceeds the output cell limit. Choose smaller source ranges.");
  }
  const outputs = [output({ name }, main.rows, main.columns, 1), output({ name: detailName }, detail.rows, detail.columns, 1)];
  const errorValues = outputs.reduce((total, table) =>
    total + table.rows.reduce((count, row) => count + row.filter(datum => datum.value.status === "error").length, 0), 0);
  const preview = Object.freeze({
    kind: "reconcileTables" as const, sources: Object.freeze([Object.freeze(primary), Object.freeze(ledger)]),
    outputs: Object.freeze(outputs.map(table => table.preview)), dataRows, skippedRows: base.skipped + flows.skipped,
    collisions: 0, errorValues, reconciliation: matches.summary
  });
  return { preview, outputs, reconciliationRule: captureWorkbookReconciliationRule(primary, ledger, options, reader) };
}

/**
 * @param target - Default in-workbook selection.
 * @param action - Validated assembly settings, which may specify multiple sources.
 * @param reader - Data, metadata and layout in one coordinate system.
 * @param allowEmptyMerge - Allow a refresh to keep its anchor after the last row has been removed.
 * @returns The complete detached result, including actual changes and collision counts.
 */
export function planWorkbookTableAssembly(target: WorkbookRange, action: WorkbookTableAssemblyAction, reader: WorkbookTableReader, allowEmptyMerge = false): WorkbookTablePlan {
  if (!Check(workbookTableAssemblyActionSchema, action as unknown)) throw new WorkbookError("invalid-input", "Choose supported table assembly options.");
  if (action.kind === "showPivotDetails") return planWorkbookPivotDetails(target, action.options, reader);
  if (action.kind === "copyAdvancedFilterResults") {
    return completeWorkbookFormulaPlan(prepareWorkbookAdvancedFilterCopy(target, action.options, reader));
  }
  if (action.kind === "remergeTables") {
    validateWorkbookRange(target);
    const recipe = reader.mergeRecipe(target.sheetId);
    if (!recipe) throw new WorkbookError("command-unavailable", "Select a result worksheet generated by a saved merge.");
    const options = refreshWorkbookMergeOptions(recipe, reader);
    return reviewWorkbookMergeRefresh(planWorkbookTableAssembly(target, { kind: "mergeTables", options }, reader, true), recipe, reader);
  }
  const sources = action.kind === "splitTable" || action.kind === "exportFilterResults" || action.kind === "extractUniqueValues"
    || action.kind === "createSummaryReport" || action.kind === "createForecastReport" ? [{ ...target }]
    : action.kind === "reconcileTables" ? [{ ...target }, parseWorkbookRange(action.options.ledger.sheetId, action.options.ledger.range)]
      : action.options.sources.map(source => parseWorkbookRange(source.sheetId, source.range));
  for (const range of sources) {
    validateWorkbookRange(range);
    reader.sheetName(range.sheetId);
  }
  if (sources.reduce((sum, range) => sum + workbookRangeSize(range), 0) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", `Select at most ${workbookTransactionCellLimit} total source cells.`);
  }
  if (action.kind === "exportFilterResults") return planWorkbookFilterExport(sources[0]!, action.options, reader);
  if (action.kind === "extractUniqueValues") return planWorkbookUniqueValues(sources[0]!, action.options, reader);
  const copy = action.kind === "copyWorksheetTables";
  for (const range of sources) {
    const merges = reader.mergedRanges(range);
    if (merges.some(merge => !copy || merge.startRow < range.startRow || merge.endRow > range.endRow
      || merge.startColumn < range.startColumn || merge.endColumn > range.endColumn)) {
      throw new WorkbookError("command-unavailable", copy ? "Include the whole merged area in the copied range." : "Split merged cells in the selected data before arranging the table.");
    }
  }
  if (action.kind === "reconcileTables") {
    const [primary, ledger] = sources;
    const options = "ruleSheetId" in action.options ? reuseWorkbookReconciliationRule(primary!, ledger!, action.options, reader) : action.options;
    return reconcile(primary!, ledger!, options, reader);
  }
  if (action.kind === "createSummaryReport") return planWorkbookSummaryReport(sources[0]!, action.options, reader);
  if (action.kind === "createForecastReport") return planWorkbookForecastReport(sources[0]!, action.options, reader);
  const headers = copy ? 0 : action.options.headers ?? 1;
  const tables = sources.map(range => readWorkbookTable(range, reader, headers, copy || action.options.includeHidden === true, copy));
  let outputs: WorkbookTablePlan["outputs"];
  let skippedRows = 0, collisions = 0;
  if (action.kind === "splitTable") {
    const { groups, width, skipped } = partitionWorkbookTable(tables[0]!, action.options, reader);
    outputs = groups.map(({ name, group, rows }) => output({ name, group }, rows, width, headers));
    skippedRows = skipped;
  } else if (action.kind === "mergeTables") {
    const { width, titles, data, skipped } = alignWorkbookTables(tables, action.options, reader);
    const rows = [...titles, ...data];
    if (!rows.length && !allowEmptyMerge) throw new WorkbookError("invalid-input", "The selected tables have no eligible rows.");
    if (rows.length * width > workbookTransactionCellLimit) throw new WorkbookError("resource-limit", "The combined table exceeds the output cell limit.");
    const destination = action.options.destination;
    if (destination?.kind === "range") {
      if (action.options.autoRefresh) throw new WorkbookError("invalid-input", "Automatic refresh requires a new result worksheet.");
      const { sheetId, startRow, startColumn, endRow, endColumn } = parseWorkbookRange(destination.sheetId, destination.start);
      const name = reader.sheetName(sheetId);
      if (startRow !== endRow || startColumn !== endColumn) throw new WorkbookError("invalid-input", "Choose a single destination cell.");
      const range = { sheetId, startRow, startColumn, endRow: startRow + Math.max(1, rows.length) - 1,
        endColumn: startColumn + (rows.length ? width : 1) - 1 };
      validateWorkbookRange(range);
      if (reader.mergedRanges(range).length) throw new WorkbookError("command-unavailable", "Choose a destination without merged cells.");
      if (action.options.contents === "links" && sources.some(source => workbookRangesOverlap(range, source))) {
        throw new WorkbookError("invalid-input", "Choose a destination outside the source ranges when creating linked results.");
      }
      collisions = rows.length ? countWorkbookMergeCollisions(range, reader) : 0;
      outputs = [output({ name, target: range }, rows, width, headers)];
    } else {
      const name = createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name));
      outputs = [output({ name: name(destination?.name ?? "Combined data") }, rows, width, headers)];
    }
    skippedRows = skipped;
  } else {
    if (new Set(sources.map(source => source.sheetId)).size !== sources.length) {
      throw new WorkbookError("invalid-input", "Select one region per worksheet when creating independent copies.");
    }
    outputs = tables.map(({ range, data }) => output({ name: reader.sheetName(range.sheetId) }, data, range.endColumn - range.startColumn + 1, 0));
  }
  const errorValues = outputs.reduce((total, table) => total + table.rows.reduce((count, row, ordinal) => {
    if (ordinal >= headers && !copy && action.options.contents === "links") return count;
    return count + row.filter(datum => datum.value.status === "error").length;
  }, 0), 0);
  const summary = Object.freeze({ kind: action.kind, sources: Object.freeze(sources.map(range => Object.freeze(range))),
    outputs: Object.freeze(outputs.map(table => table.preview)), dataRows: outputs.reduce((count, table) => count + table.rows.length - headers, 0),
    skippedRows, collisions, errorValues });
  return { preview: summary, outputs };
}
