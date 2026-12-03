import { formatWorkbookColumn, parseWorkbookRange, workbookRangeContains, workbookRangeSize, workbookRangesOverlap,
  type WorkbookCandidate, type WorkbookRange, type WorkbookTextSplitOptions } from "@quirekit/workbook";
import { v4 as uuidv4 } from "uuid";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireAiWorkbookPort, WorkbookAiRequest } from "../types";
import type { QuireAiWorkbookTask } from "./types";

/** @param a - First rectangle. @param b - Second rectangle. @returns Whether every coordinate is the same. */
function sameRange(a: WorkbookRange, b: WorkbookRange): boolean {
  return workbookRangeContains(a, b) && workbookRangeContains(b, a);
}

/** @param range - Requested read. @param allowed - One accepted rectangle. @returns Number of requested cells it covers. */
function coveredCells(range: WorkbookRange, allowed: WorkbookRange): number {
  if (range.sheetId !== allowed.sheetId) return 0;
  const rows = Math.min(range.endRow, allowed.endRow) - Math.max(range.startRow, allowed.startRow) + 1;
  const columns = Math.min(range.endColumn, allowed.endColumn) - Math.max(range.startColumn, allowed.startColumn) + 1;
  return Math.max(0, rows) * Math.max(0, columns);
}

/** @param task - A split with disjoint accepted ranges. @param range - Requested read.
 * @returns Whether the two ranges together cover every requested cell. */
export function isWorkbookSplitTaskReadCovered(task: Extract<QuireAiWorkbookTask, { kind: "split" }>, range: WorkbookRange): boolean {
  return coveredCells(range, task.source) + coveredCells(range, task.destination) === workbookRangeSize(range);
}

/** @param source - Accepted source. @param destination - Accepted output. */
export function requireWorkbookSplitTaskRanges(source: WorkbookRange, destination: WorkbookRange): void {
  if (source.startColumn !== source.endColumn || workbookRangesOverlap(source, destination)
    || source.endRow - source.startRow !== destination.endRow - destination.startRow) {
    throw new QuireDocumentSdkError("invalid-input", "Choose one source column and a disjoint destination with the same number of rows.");
  }
}

/** @param workbook - Native read and planning authority. @param task - Fixed source and output scope.
 * @param source - Model's requested source. @param options - Validated native settings.
 * @returns The bounded preview and the same normalized parameters for the write command. */
export function previewWorkbookTaskSplit(workbook: QuireAiWorkbookPort, task: Extract<QuireAiWorkbookTask, { kind: "split" }>,
  source: WorkbookRange, options: WorkbookTextSplitOptions) {
  if (!sameRange(task.source, source) || options.overwrite) {
    throw new QuireDocumentSdkError("permission-denied", "Split the complete accepted source into blank destination cells.");
  }
  if (!workbook.previewDataCleanup) throw new QuireDocumentSdkError("command-unavailable", "This workbook cannot preview text splitting.");
  const { sheetId, startRow, startColumn, endColumn } = task.destination;
  const cell = formatWorkbookColumn(startColumn) + (startRow + 1);
  const specified = options.destination;
  if (specified && (specified.sheetId !== undefined && specified.sheetId !== sheetId
    || !sameRange(parseWorkbookRange(sheetId, specified.cell.trim()), parseWorkbookRange(sheetId, cell)))) {
    throw new QuireDocumentSdkError("permission-denied", "Use the accepted destination anchor or leave destination out.");
  }
  // Bind the host's width before the native planner checks merges or reads destination cells.
  const bound = { ...options, destination: { sheetId, cell, maxColumns: endColumn - startColumn + 1 }, overwrite: false };
  const preview = workbook.previewDataCleanup(task.source, { kind: "splitTextToColumns", options: bound });
  if (preview.kind !== "splitTextToColumns" || !workbookRangeContains(task.destination, preview.output)) {
    throw new QuireDocumentSdkError("permission-denied", "The split result falls outside the accepted destination.");
  }
  return { options: bound, preview };
}

/** @param request - Captured workbook and revision. @param options - Already checked split options.
 * @returns The reference for this request's latest native preview. */
export function rememberWorkbookTaskSplit(request: WorkbookAiRequest, options: WorkbookTextSplitOptions): string {
  const ref = uuidv4();
  request.splitPreview = { ref, options };
  return ref;
}

/** @param request - Captured workbook and revision. @param params - Schema-validated split parameters.
 * @returns Native arguments for the selected preview or the explicit proposal. */
export function workbookTaskSplitOptions(request: WorkbookAiRequest, params: unknown): WorkbookTextSplitOptions {
  const args = params as WorkbookTextSplitOptions | { readonly previewRef: string };
  if (!("previewRef" in args)) return args;
  if (request.splitPreview?.ref !== args.previewRef) {
    throw new QuireDocumentSdkError("invalid-input", "Use previewRef from the latest split preview in this request.");
  }
  return request.splitPreview.options;
}

/** @param task - Accepted source and destination. @param candidate - Actual native changes before review. */
export function requireWorkbookSplitTaskCandidate(task: Extract<QuireAiWorkbookTask, { kind: "split" }>, candidate: WorkbookCandidate): void {
  const [effect] = candidate.cleanupEffects ?? [];
  if (candidate.cleanupEffects?.length !== 1 || !effect || effect.kind !== "splitTextToColumns" || effect.collisions
    || !sameRange(task.source, effect.source) || !workbookRangeContains(task.destination, effect.output)
    || !candidate.changedCells || candidate.structuredTableChanges?.length) {
    throw new QuireDocumentSdkError("permission-denied", "Review one native split that writes only inside the accepted output, without changing any table definitions.");
  }
}
