import { formatWorkbookColumn, formatWorkbookDate, formatWorkbookRange, workbookChartDataRanges, workbookRangeContains,
  type WorkbookCandidate, type WorkbookCandidateView, type WorkbookCellResult, type WorkbookChartChange, type WorkbookCommitOptions,
  type WorkbookRange, type WorkbookTableAssemblyEffect } from "@quirekit/workbook";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireDocumentChange } from "../../document-sdk/types";
import type { QuireAiWorkbookPort } from "../types";
import { presentWorkbookChartObject } from "./chart";

/** @param source - Accepted analysis rectangle. @param candidate - Native edits requested for approval. */
export function requireWorkbookAnalysisReportCandidate(source: WorkbookRange, candidate: WorkbookCandidate): void {
  const reports = candidate.tableAssemblyEffects ?? [];
  const worksheets = candidate.worksheetChanges ?? [];
  const targets = reports.flatMap(report => report.targets);
  const destinations = new Map(targets.map(target => [target.sheetId, target]));
  if (reports.some(report => report.targets.length !== 1
    || report.sources.length !== 1 || !workbookRangeContains(source, report.sources[0]!))
    || candidate.ranges.some(range => !workbookRangeContains(source, range))
    || worksheets.length !== targets.length || destinations.size !== targets.length
    || worksheets.some(({ before, after, sheetId }) => before !== null || !after || !destinations.has(sheetId))
    || candidate.structuredTableChanges?.length || (candidate.changedCells && !targets.length)
    || candidate.sample.some(({ address: { sheetId, row, column }, before }) => {
      const range = destinations.get(sheetId);
      return before !== null || !range || row < range.startRow || row > range.endRow || column < range.startColumn || column > range.endColumn;
    })) {
    throw new QuireDocumentSdkError("permission-denied", "Write analysis results only to new worksheets from the accepted source data.");
  }
}

/** @param candidate - Report outputs and charts after native worksheet allocation.
 * @returns Only charts outside the newly generated forecast sheets, subject to normal analysis chart restrictions. */
export function requireWorkbookForecastCharts(candidate: WorkbookCandidate): readonly WorkbookChartChange[] {
  const expected = new Map((candidate.tableAssemblyEffects ?? []).flatMap(report => report.forecast?.chart
    ? report.targets.map(range => [range.sheetId, range] as const) : []));
  const other: WorkbookChartChange[] = [];
  for (const change of candidate.chartChanges ?? []) {
    const { before, after } = change;
    const range = after && expected.get(after.anchor.sheetId);
    if (!after || !range) { other.push(change); continue; }
    if (before || after.type !== "line" || workbookChartDataRanges(after).some(binding => !workbookRangeContains(range, binding))) {
      throw new QuireDocumentSdkError("permission-denied", "A forecast chart must bind only to its own new result worksheet.");
    }
    expected.delete(range.sheetId);
  }
  if (expected.size) throw new QuireDocumentSdkError("invalid-input", "The forecast candidate is missing its requested chart.");
  return other;
}

/** @param result - Current native formula result. @returns A readable value or calculation status. */
function reportNumber(result: WorkbookCellResult): string {
  if (result.status === "error") return result.code;
  if (result.status === "value") return String(result.value ?? "空白");
  return result.status === "pending" ? "待计算" : "无法计算";
}

/** @param report - Prepared forecast metadata. @param target - Its result table. @param view - Calculated candidate.
 * @returns The visible predicted values and their workbook coordinates for approval. */
function forecastDetails(report: WorkbookTableAssemblyEffect, target: WorkbookRange, view: WorkbookCandidateView): readonly string[] {
  const { forecast } = report;
  if (!forecast) return [];
  const points = forecast.points.slice(0, 8).map(point => {
    const row = target.startRow + point.row;
    const period = view.readCell({ sheetId: target.sheetId, row, column: target.startColumn }).result;
    const label = forecast.cadence !== "periods" && period.status === "value" && typeof period.value === "number"
      ? formatWorkbookDate(period.value, forecast.dateSystem) : reportNumber(period);
    const column = target.startColumn + 2;
    const result = view.readCell({ sheetId: target.sheetId, row, column }).result;
    const bounds = forecast.bounds?.map((offset, index) => {
      const column = target.startColumn + offset;
      const { result } = view.readCell({ sheetId: target.sheetId, row, column });
      return `${index === 0 ? "下限" : "上限"} ${formatWorkbookColumn(column)}${row + 1} ${reportNumber(result)}`;
    }) ?? [];
    return [label, `${formatWorkbookColumn(column)}${row + 1} ${reportNumber(result)}`, ...bounds].join(" · ");
  });
  if (forecast.points.length > points.length) points.push(`另有 ${forecast.points.length - points.length} 期`);
  const title = forecast.seasonalPeriod === undefined ? `线性预测 ${forecast.points.length} 期`
    : `季节预测 ${forecast.points.length} 期 · 周期 ${forecast.seasonalPeriod}`;
  const coverage = forecast.confidenceLevel === undefined ? [] : [`预测区间覆盖率 ${Number((forecast.confidenceLevel * 100).toPrecision(8))}%`];
  return [title, ...coverage, ...points];
}

/** @param workbook - Native candidate authority. @param candidate - Checked summary worksheet edits.
 * @param options - Review lifetime and live authorization. @returns Summaries with calculated cell values from the detached workbook. */
export function presentWorkbookAnalysisReports(workbook: QuireAiWorkbookPort, candidate: WorkbookCandidate,
  options: Pick<WorkbookCommitOptions, "signal" | "authorize">): Promise<readonly QuireDocumentChange[]> {
  const reports = candidate.tableAssemblyEffects ?? [];
  if (!reports.length) return Promise.resolve([]);
  return workbook.inspectCandidate!(candidate.id, view => reports.map(report => {
    const target = report.targets[0]!;
    const source = report.sources[0]!;
    const name = view.sheetName(target.sheetId);
    const origin = `${workbook.sheetName(source.sheetId)}!${formatWorkbookRange(source)}`;
    const metrics = (report.summary ?? []).map(({ row, label, cells }) => {
      const absoluteRow = target.startRow + row;
      const entries = cells.slice(0, 8).map(cell => {
        const column = target.startColumn + cell.column;
        const result = view.readCell({ sheetId: target.sheetId, row: absoluteRow, column }).result;
        return `${formatWorkbookColumn(column)}${absoluteRow + 1} ${reportNumber(result)}`;
      });
      if (cells.length > entries.length) entries.push(`另有 ${cells.length - entries.length} 列`);
      return `${label} ${entries.join("、")}`;
    });
    const chart = report.forecast?.chart && candidate.chartChanges?.find(change => change.after?.anchor.sheetId === target.sheetId)?.after;
    const image = chart && presentWorkbookChartObject(workbook.id, candidate.baseRevision, chart, {
      read(address) {
        const { result, input } = view.readCell(address);
        return { result, formula: input?.kind === "formula" };
      }
    });
    return { kind: "inserted", section: `${name}!${formatWorkbookRange(target)}`,
      excerpt: [`来源 ${origin}`, `${report.dataRows} 行数据`, ...forecastDetails(report, target, view), ...metrics].join(" · "),
      formats: [], ...(image && { objects: [image] }) };
  }), options);
}
