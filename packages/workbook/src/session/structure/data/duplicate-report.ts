import { v4 as uuidv4 } from "uuid";
import { countWorkbookDuplicates } from "../../../data/duplicate-frequency/count";
import type { WorkbookDuplicateReportOptions } from "../../../data/duplicate-frequency/types";
import { copyWorkbookCell } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import type { WorkbookRange } from "../../../model/types";
import { workbookFrequencyChart } from "../../../presentation/chart/frequency";
import type { WorkbookPositionEdit } from "../../../structure/types";
import { validateWorkbookWorksheetName } from "../../../structure/worksheets";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { draftDataResult } from "../../calculation/draft-result";
import { applyWorksheetToDraft } from "../worksheet";

/**
 * @param overlay - Current detached worksheet data.
 * @param source - Worksheet, authorization and calculation ports.
 * @param target - Data to count.
 * @param options - Output identity, labels and chart choice.
 * @param inputChanges - Whether committed calculation is stale within this batch.
 * @param positions - Earlier axis changes in this batch.
 * @param scopes - Authorized write ranges used by publication.
 * @returns The prepared worksheet insertion and optional native chart.
 */
export function writeWorkbookDuplicateReport(
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, target: WorkbookRange,
  options: WorkbookDuplicateReportOptions, inputChanges: boolean, positions: readonly WorkbookPositionEdit[], scopes: WorkbookRange[]
) {
  const { groups } = countWorkbookDuplicates(target, options.headers ?? false, address => draftDataResult(overlay, source, address, inputChanges));
  if (!groups.length) throw new WorkbookError("invalid-input", "The selection contains no repeated values to report.");
  const stem = options.name ?? "Duplicate values";
  validateWorkbookWorksheetName(stem);
  const existing = new Set(overlay.worksheetList().map(sheet => sheet.name.toUpperCase()));
  let name = stem;
  for (let index = 2; existing.has(name.toUpperCase()); index++) {
    const suffix = ` (${index})`;
    name = stem.slice(0, 31 - suffix.length) + suffix;
  }
  const sheetId = options.sheetId ?? uuidv4();
  const worksheet = applyWorksheetToDraft(overlay, source, { kind: "insert", name, newSheetId: sheetId }, target.sheetId, positions, scopes)!;
  const rows = [options.labels ?? ["Value", "Occurrences"], ...groups.map(({ value, count }) => [value, count] as const)];
  for (const [row, pair] of rows.entries()) for (const [column, value] of pair.entries()) {
    overlay.set({ address: { sheetId, row, column }, input: copyWorkbookCell({ kind: "value", value }), format: null, hyperlink: null });
  }
  if (options.chart === false) return { worksheet };
  return { worksheet, chart: workbookFrequencyChart(sheetId, name, groups.length) };
}
