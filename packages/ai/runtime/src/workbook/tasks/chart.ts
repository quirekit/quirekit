import { formatWorkbookRange, parseWorkbookRange, readWorkbookChartData, workbookChartAnchorRange, workbookChartDataRanges,
  workbookRangeContains, type WorkbookCandidate, type WorkbookChart, type WorkbookChartChange, type WorkbookChartPointReader,
  type WorkbookCommandCall, type WorkbookCommandTarget, type WorkbookRange } from "@quirekit/workbook";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireDocumentChange, QuireDocumentObjectChange } from "../../document-sdk/types";
import type { QuireAiWorkbookPort, WorkbookAiTarget } from "../types";
import type { QuireAiWorkbookChartReviewSource } from "./types";

/** @param source - Accepted analysis data. @param command - Operation with checked native chart parameters. */
export function requireWorkbookAnalysisChartWrite(source: WorkbookRange, command: WorkbookCommandCall<WorkbookCommandTarget>): void {
  if (command.name !== "createChart" || command.target === "workbook" || !workbookRangeContains(source, command.target)) {
    throw new QuireDocumentSdkError("permission-denied", "Target only data inside the analysis selection. Set params.position for chart placement on that worksheet.");
  }
  type Reference = Extract<WorkbookAiTarget, { sheetId: string }>;
  const { binding } = command.params as {
    binding?: { categories?: Reference; series: readonly { values: Reference; xValues?: Reference; nameCell?: Reference }[] }
  };
  if (!binding) return;
  const references = [binding.categories, ...binding.series.flatMap(series => [series.values, series.xValues, series.nameCell])];
  for (const reference of references) {
    if (reference && !workbookRangeContains(source, parseWorkbookRange(reference.sheetId, reference.range))) {
      throw new QuireDocumentSdkError("permission-denied", "Chart categories, X and Y values, and name cells must be inside the analysis selection.");
    }
  }
}

/** @param source - Accepted analysis data. @param charts - Resolved edits on the source worksheet. */
export function requireWorkbookAnalysisChartCandidate(source: WorkbookRange, charts: readonly WorkbookChartChange[]): void {
  if (charts.some(({ before, after }) =>
    before !== null || after === null || after.anchor.sheetId !== source.sheetId
    || workbookChartDataRanges(after).some(range => !workbookRangeContains(source, range)))) {
    throw new QuireDocumentSdkError("permission-denied", "The analysis candidate must add charts that only reference the accepted selection.");
  }
}

/** @param workbookId - Host workbook for the review. @param revision - The approved proposal's basis.
 * @param chart - Native chart to be created. @param reader - Values of the source or detached result.
 * @returns An editable chart's rendered representation for the review. */
export function presentWorkbookChartObject(workbookId: string, revision: number, chart: WorkbookChart,
  reader: WorkbookChartPointReader): QuireDocumentObjectChange {
  const data = readWorkbookChartData(chart, reader);
  const image: QuireAiWorkbookChartReviewSource = { kind: "workbook-chart", workbookId, revision, chart, data };
  return { kind: "inserted", label: chart.title || chart.type, after: { source: image } };
}

/** @param workbook - Readable workbook at the candidate's base revision. @param candidate - Checked chart insertions.
 * @returns Review entries and detached native data for rendering at any later time. */
export function presentWorkbookAnalysisCharts(workbook: QuireAiWorkbookPort, candidate: WorkbookCandidate): readonly QuireDocumentChange[] {
  const inserted = new Set(candidate.worksheetChanges?.filter(change => change.before === null).map(change => change.sheetId));
  return (candidate.chartChanges ?? []).flatMap(({ after: chart }): QuireDocumentChange[] => {
    if (!chart || inserted.has(chart.anchor.sheetId)) return [];
    // This chart reads the unchanged source. Charts in new reports are rendered from the calculated candidate.
    const image = presentWorkbookChartObject(workbook.id, candidate.baseRevision, chart, {
      read(address) {
        const { input, result } = workbook.readCell!(address);
        return { result, formula: input?.kind === "formula" };
      },
      ...(workbook.isCellHidden && { hidden: address => workbook.isCellHidden!(address) })
    });
    const area = workbookChartAnchorRange(chart.anchor);
    const section = `${workbook.sheetName(area.sheetId)}!${formatWorkbookRange(area)}`;
    const sources = [...new Set(workbookChartDataRanges(chart).map(formatWorkbookRange))];
    return [{ kind: "inserted", section, excerpt: `${image.label} · ${sources.join(", ")}`, formats: [], objects: [image] }];
  });
}
