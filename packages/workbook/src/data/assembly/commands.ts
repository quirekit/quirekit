import { defineWorkbookCommand } from "../../commands/definition";
import { workbookTableAssemblyParameters } from "./schema";

/** Canonical table assembly commands discovered by the workbench and AI. */
export const workbookTableAssemblyCommands = {
  splitTable: defineWorkbookCommand({
    description: "Split the target range into new worksheets grouped by the typed values in one worksheet column. Keep the selected number of header rows and copy values or create native links. Preview with previewTableAssembly.",
    target: "range", category: "Table assembly", requires: ["worksheet-edit"], risk: "policy",
    params: workbookTableAssemblyParameters.splitTable,
    run({ assembleTable }, options) { assembleTable({ kind: "splitTable", options }); }
  }),
  mergeTables: defineWorkbookCommand({
    description: "Append source ranges vertically. Align columns by position or last header row. Optionally remove duplicate rows or label their sources. Write to a new worksheet or to a specified destination cell. New result worksheets save the merge settings for remergeTables and can opt into autoRefresh. Preview with previewTableAssembly before setting overwrite.",
    target: "range", category: "Table assembly", risk: "policy", readsCalculatedValues: true,
    params: workbookTableAssemblyParameters.mergeTables,
    run({ assembleTable }, options) { assembleTable({ kind: "mergeTables", options }); }
  }),
  remergeTables: defineWorkbookCommand({
    description: "Refresh a generated merge on its result worksheet using the saved sources and options. Target the existing result worksheet. Use previewTableAssembly with kind remergeTables to inspect the new range and any old cells to clear. Set overwrite after reviewing existing destination contents.",
    target: "range", category: "Table assembly", risk: "policy", readsCalculatedValues: true,
    params: workbookTableAssemblyParameters.remergeTables,
    /** @param context - Native assembly writer. @param options - Reviewed replacement permission. */
    run({ assembleTable }, options) { assembleTable({ kind: "remergeTables", options }); }
  }),
  setMergeAutoRefresh: defineWorkbookCommand({
    description: "Enable or disable automatic refresh of the saved merge on the result worksheet. Target its first generated cell. The setting applies to future source changes. Use remergeTables to rebuild the result now.",
    target: "range", category: "Table assembly", requires: ["worksheet-edit"], risk: "policy",
    params: workbookTableAssemblyParameters.setMergeAutoRefresh,
    /** @param context - Saved result writer. @param options - New automatic refresh setting. */
    run({ setMergeAutoRefresh }, { enabled }) { setMergeAutoRefresh(enabled); }
  }),
  reconcileTables: defineWorkbookCommand({
    description: "Reconcile the target table against ledger amounts grouped by an exact typed key and optional currency. Require unique transaction IDs, report duplicates and unmatched rows, and create two auditable worksheets with formulas and source links. The main result saves the rule. To reuse it, supply ruleSheetId from the earlier report, target the current primary range, and specify the current ledger range. Match saved column titles exactly. For previewTableAssembly use params.action={kind:'reconcileTables',options:commandParams}.",
    target: "range", category: "Table assembly", requires: ["worksheet-edit"], risk: "policy",
    params: workbookTableAssemblyParameters.reconcileTables,
    run({ assembleTable }, options) { assembleTable({ kind: "reconcileTables", options }); }
  }),
  createSummaryReport: defineWorkbookCommand({
    description: "Create an editable summary worksheet from the target data rectangle. Keep selected column values through native worksheet references (default), or copy typed values. Add links to source rows and native summary formulas for sum, average, numeric count, minimum, or maximum. Set columns and valueColumns using absolute worksheet letters. Use metrics for the requested totals.",
    target: "range", category: "Table assembly", requires: ["worksheet-edit"], risk: "policy",
    params: workbookTableAssemblyParameters.createSummaryReport,
    /** @param context - Native assembly writer. @param options - Result fields and aggregation settings. */
    run({ assembleTable }, options) { assembleTable({ kind: "createSummaryReport", options }); }
  }),
  createForecastReport: defineWorkbookCommand({
    description: "Create an editable forecast worksheet from an increasing numeric or date series. Use absolute timeColumn and valueColumn letters and the number of future periods. The default fits a linear trend. seasonalPeriod adds effects for a repeating cycle on a regular timeline. confidenceLevel adds prediction bounds for individual future values. Native formulas recalculate from retained history and source links. Include an editable line chart unless chart is false.",
    target: "range", category: "Table assembly", requires: ["worksheet-edit"], risk: "policy",
    params: workbookTableAssemblyParameters.createForecastReport,
    /** @param context - Native worksheet writer. @param options - Source fields, intervals and output. */
    run({ assembleTable }, options) { assembleTable({ kind: "createForecastReport", options }); }
  }),
  extractUniqueValues: defineWorkbookCommand({
    description: "Read the exact source rectangle row by row and write distinct nonempty displayed text into one new worksheet. Keep first occurrences, case and spaces. Include every selected row, and use evaluated formulas and number formats. Preview with previewTableAssembly using action.kind extractUniqueValues and options {}. The source is unchanged.",
    target: "range", category: "Data", requires: ["worksheet-edit"], risk: "policy", readsCalculatedValues: true,
    params: workbookTableAssemblyParameters.extractUniqueValues,
    /** @param context - Native workbook table writer. @param options - Optional worksheet name and heading. */
    run({ assembleTable }, options) { assembleTable({ kind: "extractUniqueValues", options }); }
  }),
  exportFilterResults: defineWorkbookCommand({
    description: "Create new worksheets from the visible records in the target range (include its first header row). Optional selection further filters that column by exact labels or blanks. Choose rows, groups by the filter column, counts, or counts with a chart. Preview with previewTableAssembly. Source filters and cells are preserved.",
    target: "range", category: "Table assembly", requires: ["worksheet-edit"], risk: "policy",
    params: workbookTableAssemblyParameters.exportFilterResults,
    /** @param context - Native workbook table writer. @param options - Content and classification column. */
    run({ assembleTable }, options) { assembleTable({ kind: "exportFilterResults", options }); }
  }),
  copyAdvancedFilterResults: defineWorkbookCommand({
    description: "Copy matching records from the target list as typed values to an explicit destination. Include the list header. The separate criteria range is on that worksheet. Conditions in a criteria row require all tests; different rows accept any. Optional uniqueOnly keeps first occurrences. Use destination.start for all fields or destination.headers for one row of existing field names. Review the exact output with previewTableAssembly before confirming overwrite. Current row visibility is preserved.",
    target: "range", category: "Data", risk: "policy", readsCalculatedValues: true,
    params: workbookTableAssemblyParameters.copyAdvancedFilterResults,
    /** @param context - Native assembly writer. @param options - Criteria and approved destination. */
    run({ assembleTable }, options) { assembleTable({ kind: "copyAdvancedFilterResults", options }); }
  })
};
