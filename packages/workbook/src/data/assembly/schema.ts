import { Type } from "typebox";
import { workbookColumns, workbookTransactionCellLimit } from "../../model/range";
import { workbookAdvancedFilterProperties } from "../filter/advanced/schema";
import { workbookSummaryMetrics } from "./summary/metrics";

/** Maximum number of result tables prepared in one operation. */
export const maximumWorkbookTableOutputs = 128;
/** Maximum number of future points written by one forecast. */
export const maximumWorkbookForecastPeriods = 120;
/** Maximum number of explicitly selected labels in one reusable filter export. */
export const maximumWorkbookFilterExportValues = 128;
/** Longest raw label allowed in an explicit filter export. */
export const maximumWorkbookFilterExportValueLength = 2_048;

const worksheetId = Type.String({ minLength: 1, maxLength: 255 });
const worksheetName = Type.String({ minLength: 1, maxLength: 31 });
const address = Type.String({ minLength: 1, maxLength: 32, description: "A1 coordinates within the specified worksheet." });
const reference = Type.Object({ sheetId: worksheetId, range: address }, { additionalProperties: false });
const column = Type.String({ pattern: "^[A-Za-z]{1,3}$", description: "Absolute A1 column letters inside the selected range." });
const headers = Type.Optional(Type.Integer({ minimum: 0, maximum: 100, description: "Leading header rows, default 1." }));
/** @param minimum - Fewest rectangles needed for the operation. @returns Bounded sheet and A1 references. */
const sources = (minimum: number) => Type.Array(reference, { minItems: minimum, maxItems: maximumWorkbookTableOutputs });
const settings = {
  headers,
  includeHidden: Type.Optional(Type.Boolean()),
  copyFormats: Type.Optional(Type.Boolean()),
  contents: Type.Optional(Type.Union([Type.Literal("values"), Type.Literal("links")], { description: "Copy evaluated values, or generate native links to source data cells." }))
};

/** Configuration persisted for a generated merge and reused on refresh. */
export const workbookMergeRecipeSettingsSchema = Type.Object({
  ...settings, sources: sources(2),
  align: Type.Optional(Type.Union([Type.Literal("position"), Type.Literal("title")])),
  deduplicate: Type.Optional(Type.Boolean()),
  sourceColumn: Type.Optional(Type.String({ minLength: 1, maxLength: 128, description: "Name of the output column identifying source worksheets." })),
  followSourceRows: Type.Optional(Type.Boolean({ description: "Include new records below saved source ranges when refreshing the generated result." })),
  autoRefresh: Type.Optional(Type.Boolean({ description: "For a new result worksheet, rewrite its generated cells as part of future changes to its sources. Requires authority to write the result." }))
}, { additionalProperties: false });

/** Shared, JSON-serializable inputs used in read previews and native commands. */
export const workbookTableAssemblyParameters = {
  splitTable: Type.Object({
    ...settings, column, includeBlankKeys: Type.Optional(Type.Boolean()),
    prefix: Type.Optional(Type.String({ maxLength: 31 })), blankName: Type.Optional(worksheetName)
  }, { additionalProperties: false }),
  mergeTables: Type.Object({
    ...workbookMergeRecipeSettingsSchema.properties,
    destination: Type.Optional(Type.Union([
      Type.Object({ kind: Type.Literal("sheet"), name: Type.Optional(worksheetName) }, { additionalProperties: false }),
      Type.Object({ kind: Type.Literal("range"), sheetId: worksheetId, start: address,
        overwrite: Type.Optional(Type.Boolean({ description: "Apply after reviewing collisions in the destination." })) }, { additionalProperties: false })
    ]))
  }, { additionalProperties: false }),
  remergeTables: Type.Object({
    overwrite: Type.Optional(Type.Boolean({ description: "Set after reviewing the saved result and the old cells that will be replaced or cleared." }))
  }, { additionalProperties: false }),
  setMergeAutoRefresh: Type.Object({
    enabled: Type.Boolean({ description: "Whether future source edits automatically refresh this saved merge." })
  }, { additionalProperties: false }),
  reconcileTables: Type.Union([
    Type.Object({
      ledger: reference, primaryKey: column, primaryAmount: column, ledgerId: column, ledgerKey: column, ledgerAmount: column,
      currencies: Type.Optional(Type.Object({ primary: column, ledger: column }, { additionalProperties: false })),
      headers,
      includeHidden: Type.Optional(Type.Boolean({ description: "Include hidden and filtered records, default true." })),
      decimals: Type.Optional(Type.Integer({ minimum: 0, maximum: 6, description: "Amount decimals. Round each input before summing, default 2." })),
      name: Type.Optional(worksheetName), detailName: Type.Optional(worksheetName)
    }, { additionalProperties: false, examples: [{
      ledger: { sheetId: "receipts", range: "A1:C5" }, primaryKey: "A", primaryAmount: "D",
      ledgerId: "A", ledgerKey: "B", ledgerAmount: "C"
    }] }),
    Type.Object({
      ruleSheetId: Type.String({ minLength: 1, maxLength: 255, description: "Sheet ID of the earlier report with a saved reconciliation rule." }),
      ledger: reference, name: Type.Optional(worksheetName), detailName: Type.Optional(worksheetName)
    }, { additionalProperties: false, description: "Reuse a saved rule. Target the new primary range and supply the new ledger range." })
  ]),
  createSummaryReport: Type.Object({
    ...settings, name: Type.Optional(worksheetName),
    columns: Type.Optional(Type.Array(column, { minItems: 1, maxItems: workbookColumns, description: "Source columns to include in report order." })),
    valueColumns: Type.Optional(Type.Array(column, { minItems: 1, maxItems: workbookColumns, description: "Included source columns to summarize. Omit to detect numeric columns." })),
    metrics: Type.Optional(Type.Array(Type.Union(workbookSummaryMetrics.map(value => Type.Literal(value))),
      { minItems: 1, maxItems: workbookSummaryMetrics.length, description: "Native summary formulas, default sum and average. count counts numeric values." }))
  }, { additionalProperties: false, examples: [{ name: "金额汇总", columns: ["A", "D"], valueColumns: ["D"], metrics: ["sum", "average"] }] }),
  createForecastReport: Type.Object({
    ...settings, name: Type.Optional(worksheetName), timeColumn: column, valueColumn: column,
    periods: Type.Optional(Type.Integer({ minimum: 1, maximum: maximumWorkbookForecastPeriods, description: "Future points to create, default 2." })),
    cadence: Type.Optional(Type.Union([Type.Literal("periods"), Type.Literal("days"), Type.Literal("months")], {
      description: "Numerical periods (default) or whole Excel date serials advanced by days or calendar months."
    })),
    step: Type.Optional(Type.Number({ exclusiveMinimum: 0, description: "Positive time step. Monthly forecasts default to one month. Other forecasts use the first observed interval for seasonal fits or the last observed interval for linear fits." })),
    seasonalPeriod: Type.Optional(Type.Integer({ minimum: 2, maximum: 366,
      description: "Observations in one repeating cycle. Requires a regular timeline with at least two cycles. Omit for ordinary linear regression." })),
    confidenceLevel: Type.Optional(Type.Number({ minimum: 0.5, maximum: 0.999,
      description: "Coverage for lower and upper prediction bounds for each future observation, for example 0.95. Omit to skip bounds." })),
    chart: Type.Optional(Type.Boolean({ description: "Include an editable line chart, default true." }))
  }, { additionalProperties: false, examples: [{ name: "实收预测", timeColumn: "A", valueColumn: "B", periods: 2 }] }),
  exportFilterResults: Type.Object({
    column,
    mode: Type.Union([Type.Literal("counts"), Type.Literal("chart"), Type.Literal("rows"), Type.Literal("groups")], {
      description: "counts writes labels, counts, and shares. chart adds a column chart. rows copies visible records. groups makes one worksheet per filter label."
    }),
    selection: Type.Optional(Type.Object({
      values: Type.Array(Type.String({ minLength: 1, maxLength: maximumWorkbookFilterExportValueLength }),
        { maxItems: maximumWorkbookFilterExportValues, description: "Exact filter labels, matched case-insensitively." }),
      blanks: Type.Boolean({ description: "Also include blank values in the filter column." })
    }, { additionalProperties: false, description: "When present, export only visible records matching one of these labels or an explicitly included blank." })),
    copyFormats: Type.Optional(Type.Boolean())
  }, { additionalProperties: false }),
  copyAdvancedFilterResults: Type.Object({
    ...workbookAdvancedFilterProperties,
    destination: Type.Union([
      Type.Object({ sheetId: worksheetId, start: address, overwrite: Type.Optional(Type.Boolean()) }, { additionalProperties: false }),
      Type.Object({ sheetId: worksheetId, headers: address, overwrite: Type.Optional(Type.Boolean()) }, { additionalProperties: false })
    ], { description: "Either a result anchor for all fields, or a row of existing headings in the output order. Confirm overwrite after inspecting the preview." }),
    expectedDataRows: Type.Optional(Type.Integer({ minimum: 0, maximum: workbookTransactionCellLimit,
      description: "Optional data row count from the preview. Reject a changed output size before writing." })),
    copyFormats: settings.copyFormats
  }, { additionalProperties: false }),
  showPivotDetails: Type.Object({
    id: Type.String({ minLength: 1, maxLength: 128, description: "Stable PivotTable ID from the pivotTables query." }),
    name: Type.Optional(worksheetName),
    newSheetId: Type.Optional(Type.String({ minLength: 1, maxLength: 255, description: "Host-assigned worksheet ID. Omit to allocate one automatically." }))
  }, { additionalProperties: false }),
  extractUniqueValues: Type.Object({
    name: Type.Optional(worksheetName),
    label: Type.Optional(Type.String({ minLength: 1, maxLength: 128, description: "Heading for the output column." }))
  }, { additionalProperties: false }),
  copyWorksheetTables: Type.Object({ sources: sources(1), copyFormats: Type.Optional(Type.Boolean()) }, { additionalProperties: false })
};

/** Bounded preview schema for the workbook reader and central AI tools. */
export const workbookTableAssemblyActionSchema = Type.Union([
  Type.Object({ kind: Type.Literal("splitTable"), options: workbookTableAssemblyParameters.splitTable }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("mergeTables"), options: workbookTableAssemblyParameters.mergeTables }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("remergeTables"), options: workbookTableAssemblyParameters.remergeTables }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("reconcileTables"), options: workbookTableAssemblyParameters.reconcileTables }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("createSummaryReport"), options: workbookTableAssemblyParameters.createSummaryReport }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("createForecastReport"), options: workbookTableAssemblyParameters.createForecastReport }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("extractUniqueValues"), options: workbookTableAssemblyParameters.extractUniqueValues }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("exportFilterResults"), options: workbookTableAssemblyParameters.exportFilterResults }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("copyAdvancedFilterResults"), options: workbookTableAssemblyParameters.copyAdvancedFilterResults }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("showPivotDetails"), options: workbookTableAssemblyParameters.showPivotDetails }, { additionalProperties: false }),
  Type.Object({ kind: Type.Literal("copyWorksheetTables"), options: workbookTableAssemblyParameters.copyWorksheetTables }, { additionalProperties: false })
]);
