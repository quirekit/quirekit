import type { WorkbookRange, WorkbookReconciliationSummary, WorkbookTableAssemblyEffect, WorkbookTableAssemblyPreview, WorkbookTableValue } from "@quirekit/workbook";
import { boundWorkbookPage, presentWorkbookRange } from "./view";

/** @param value - Evaluated result grouped or copied from the workbook. @returns A bounded typed value. */
function sampleValue(value: WorkbookTableValue): WorkbookTableValue {
  if (value.status !== "value" || typeof value.value !== "string" || value.value.length <= 64) return value;
  return { status: "value", value: value.value.slice(0, 64).replace(/\p{Surrogate}$/u, "") + "…" };
}

/** @param range - Exact workbook rectangle. @param sheetName - Lookup for readable worksheet names.
 * @returns Stable ID, visible name and A1 notation. */
function namedRange(range: WorkbookRange, sheetName: (id: string) => string) {
  return { ...presentWorkbookRange(range), sheet: sheetName(range.sheetId) };
}

/** @param summary - Complete reconciliation outcome. @returns Exact counts and a bounded sample of regional currency totals. */
function presentReconciliation(summary: WorkbookReconciliationSummary) {
  return { ...summary, currencyCount: summary.totals.length, totals: summary.totals.slice(0, 12) };
}

/** @param preview - Read-only assembly plan. @param sheetName - Readable worksheet names.
 * @param offset - First requested result. @param limit - Maximum included results.
 * @returns A bounded page with exact counts and typed data samples. */
export function presentWorkbookTablePreview(preview: WorkbookTableAssemblyPreview, sheetName: (id: string) => string, offset: number, limit: number) {
  const { sources, outputs, cleared, reconciliation, ...summary } = preview;
  const entries = outputs.slice(offset, offset + limit).map(({ group, sample, target, summary, forecast, ...output }) => ({
    ...output, ...(group && { group: sampleValue(group) }), ...(target && { target: namedRange(target, sheetName) }),
    ...(summary && { summary: summary.map(({ cells, ...metric }) => ({ ...metric, columnCount: cells.length, cells: cells.slice(0, 6) })) }),
    ...(forecast && { forecast: { ...forecast, periodCount: forecast.points.length, points: forecast.points.slice(0, 8) } }),
    sample: sample.slice(0, 3).map(row => row.slice(0, 6).map(sampleValue))
  }));
  const following = offset + entries.length;
  const page = boundWorkbookPage(entries, offset, following < outputs.length ? following : null);
  return { ...summary, ...(reconciliation && { reconciliation: presentReconciliation(reconciliation) }),
    ...(cleared?.length && { cleared: cleared.map(range => namedRange(range, sheetName)) }),
    sourceCount: sources.length, sources: sources.slice(0, 4).map(range => namedRange(range, sheetName)),
    outputCount: outputs.length, outputs: page.entries, nextOffset: page.nextOffset };
}

/** @param effects - Current candidate or committed writes.
 * @param names - Visible labels for the affected worksheet IDs. @returns Bounded actual ranges and counts. */
export function presentWorkbookTableEffects(effects: readonly WorkbookTableAssemblyEffect[] = [], names: ReadonlyMap<string, string>) {
  /** @param id - Workbook worksheet. @returns Name from the reported revision or its stable ID. */
  function sheetName(id: string): string { return names.get(id) ?? id; }
  return effects.slice(0, 12).map(({ sources, targets, cleared, reconciliation, summary, forecast, ...effect }) => ({
    ...effect, ...(reconciliation && { reconciliation: presentReconciliation(reconciliation) }),
    ...(summary && { metrics: summary.map(({ label, row, cells }) => ({ label, row, columnCount: cells.length })) }),
    ...(forecast && { forecast: { cadence: forecast.cadence, step: forecast.step, periodCount: forecast.points.length,
      seasonalPeriod: forecast.seasonalPeriod, confidenceLevel: forecast.confidenceLevel, chart: Boolean(forecast.chart) } }),
    ...(cleared?.length && { cleared: cleared.map(range => namedRange(range, sheetName)) }),
    sourceCount: sources.length, targetCount: targets.length,
    sources: sources.slice(0, 4).map(range => namedRange(range, sheetName)),
    targets: targets.slice(0, 6).map(range => namedRange(range, sheetName))
  }));
}

/** @param effect - Proposed native table change. @returns Approval text with visible destinations and overwrite impact. */
export function describeWorkbookTableEffect(effect: ReturnType<typeof presentWorkbookTableEffects>[number]): string {
  const { kind, dataRows, skippedRows, targets, targetCount, cleared, collisions, errorValues, reconciliation, forecast } = effect;
  const locations = targets.map(({ sheet, range }) => `"${sheet}" ${range}`);
  if (targetCount > targets.length) locations.push(`${targetCount - targets.length} more tables`);
  const detail = [
    ...(skippedRows ? [`Skip ${skippedRows} source data rows.`] : []),
    ...(collisions ? [`Replace or clear ${collisions} existing cells.`] : []),
    ...(cleared?.length ? [`Clear the old result at ${cleared.map(({ sheet, range }) => `"${sheet}" ${range}`).join(", ")}.`] : []),
    ...(errorValues ? [`Save ${errorValues} error values as text.`] : [])
  ];
  const operation = assemblyVerbs[kind];
  if (kind === "showPivotDetails") {
    const [cell, source] = effect.sources;
    if (cell && source) detail.unshift(`PivotTable value at "${cell.sheet}" ${cell.range} uses the cached source "${source.sheet}" ${source.range}.`);
  }
  if (forecast) {
    detail.push(`Create ${forecast.periodCount} future points using a step of ${forecast.step} ${forecast.cadence}.`);
    if (forecast.seasonalPeriod !== undefined) detail.push(`Fit an additive seasonal cycle of ${forecast.seasonalPeriod} observations.`);
    if (forecast.confidenceLevel !== undefined) detail.push(`Calculate prediction bounds with coverage ${forecast.confidenceLevel}.`);
  }
  if (reconciliation) {
    const { matchedRows, unmatchedRows, flaggedRows, invalidPrimaryRows } = reconciliation;
    detail.unshift(`Match ${matchedRows} ledger rows. Report ${unmatchedRows} without a counterpart, ${flaggedRows} flagged ledger rows, and ${invalidPrimaryRows} ineligible primary rows.`);
    for (const { currency, expected, matched, difference, unmatched } of reconciliation.totals.slice(0, 6)) {
      detail.push(`${currency ?? "Single currency"}: expected ${expected}, matched ${matched}, difference ${difference}, unmatched ${unmatched}.`);
    }
    if (reconciliation.currencyCount > 6) detail.push(`Other totals are in the report for ${reconciliation.currencyCount - 6} currencies.`);
  }
  return [`${operation} ${dataRows} data rows into ${locations.join(", ")}.`, ...detail].join(" ");
}

const assemblyVerbs: Readonly<Record<WorkbookTableAssemblyEffect["kind"], string>> = {
  splitTable: "Split", mergeTables: "Combine", remergeTables: "Refresh", reconcileTables: "Reconcile", createSummaryReport: "Summarize",
  createForecastReport: "Forecast from", exportFilterResults: "Export", copyAdvancedFilterResults: "Copy matched",
  showPivotDetails: "Extract", extractUniqueValues: "Extract"
};
