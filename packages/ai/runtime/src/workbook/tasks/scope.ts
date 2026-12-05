import { formatWorkbookRange, parseWorkbookRange, workbookRangeContains, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookCandidate, type WorkbookEdit, type WorkbookRange } from "@quirekit/workbook";
import { Type } from "typebox";
import { QuireDocumentSdkError } from "../../document-sdk/error";
import type { QuireAiWorkbookPort, WorkbookAiRequest } from "../types";
import { requireWorkbookAnalysisChartCandidate, requireWorkbookAnalysisChartWrite } from "./chart";
import { requireWorkbookFormulaTargets, workbookFormulaTaskCommands } from "./formula";
import { requireWorkbookAnalysisReportCandidate, requireWorkbookForecastCharts } from "./report";
import { isWorkbookSplitTaskReadCovered, previewWorkbookTaskSplit, requireWorkbookSplitTaskCandidate, requireWorkbookSplitTaskRanges,
  workbookTaskSplitOptions } from "./split";
import type { QuireAiWorkbookTask } from "./types";

const literal = Type.Union([Type.String(), Type.Number(), Type.Boolean()]);
const fillParameters = Type.Union([
  Type.Object({ value: literal }, { additionalProperties: false }),
  Type.Object({ cells: Type.Array(Type.Array(Type.Object({ kind: Type.Literal("value"), value: literal }, { additionalProperties: false }),
    { minItems: 1 }), { minItems: 1 }) }, { additionalProperties: false })
], { examples: [{ value: "0008" }, { cells: [[{ kind: "value", value: 8 }], [{ kind: "value", value: 9 }]] }] });
const reviewedSplit = Type.Object({
  previewRef: Type.String({ format: "uuid", description: "Reference from the latest successful split preview in this request." })
}, { additionalProperties: false });

/** @param task - Trusted host's accepted scope. @param workbook - Workbook associated with it.
 * @returns Detached coordinates shared by tool discovery and execution. */
export function captureWorkbookTask(task: QuireAiWorkbookTask, workbook: QuireAiWorkbookPort): QuireAiWorkbookTask {
  workbook.sheetName(task.source.sheetId);
  const source = Object.freeze(parseWorkbookRange(task.source.sheetId, formatWorkbookRange(task.source)));
  if (task.kind === "analysis") {
    const commands = workbook.isEditable() ? workbook.commands() : [];
    const allowChartCreation = task.allowChartCreation === true && typeof workbook.readCell === "function"
      && commands.some(command => command.name === "createChart");
    const allowReportCreation = task.allowReportCreation === true && typeof workbook.inspectCandidate === "function"
      && commands.some(command => command.name === "createSummaryReport");
    const allowForecastCreation = task.allowForecastCreation === true && typeof workbook.inspectCandidate === "function"
      && commands.some(command => command.name === "createForecastReport");
    return Object.freeze({ ...task, source, allowChartCreation, allowReportCreation, allowForecastCreation });
  }
  if (task.kind === "wrap") {
    if (workbookRangeSize(source) > workbookTransactionCellLimit) {
      throw new QuireDocumentSdkError("resource-limit", "Choose a smaller selection of text to wrap.");
    }
    return Object.freeze({ ...task, source });
  }
  if (task.kind !== "formula" && task.destination.sheetId !== source.sheetId) {
    throw new QuireDocumentSdkError("invalid-input", "Choose the source and destination on the same worksheet.");
  }
  if (workbookRangeSize(task.destination) > workbookTransactionCellLimit) {
    throw new QuireDocumentSdkError("resource-limit", `Choose a destination of no more than ${workbookTransactionCellLimit} cells.`);
  }
  if (!workbook.readCell) throw new QuireDocumentSdkError("command-unavailable", "Cannot verify blank cells in this workbook.");
  workbook.sheetName(task.destination.sheetId);
  const destination = Object.freeze(parseWorkbookRange(task.destination.sheetId, formatWorkbookRange(task.destination)));
  if (task.kind === "formula" && (!workbook.beginStagedEdit || !workbook.inspectCandidate)) {
    throw new QuireDocumentSdkError("command-unavailable", "This workbook cannot calculate a formula candidate for review.");
  }
  if (task.kind === "split") {
    requireWorkbookSplitTaskRanges(source, destination);
    if (!workbook.previewDataCleanup) throw new QuireDocumentSdkError("command-unavailable", "This workbook cannot preview text splitting.");
  }
  return Object.freeze({ ...task, source, destination });
}

/** @param task - Active scoped workflow. @param range - Requested physical rectangle. */
export function requireWorkbookTaskRead(task: QuireAiWorkbookTask, range: WorkbookRange): void {
  if (task.kind === "split" && isWorkbookSplitTaskReadCovered(task, range)) return;
  if (workbookRangeContains(task.source, range) || "destination" in task && workbookRangeContains(task.destination, range)) return;
  throw new QuireDocumentSdkError("permission-denied", "Use only the reference and destination ranges accepted for this task.");
}

/** @param workbook - Registry of native commands. @param task - Scoped workflow, when opened.
 * @returns Model command descriptions for precisely the operations this host authorizes. */
export function workbookTaskCommands(workbook: QuireAiWorkbookPort, task: QuireAiWorkbookTask | undefined) {
  if (!task) return workbook.commands().filter(command => !command.hostOnly);
  if (task.kind === "formula") return workbookFormulaTaskCommands(workbook.commands());
  if (task.kind === "wrap") return workbook.commands().filter(command => command.name === "insertCellLineBreaks");
  if (task.kind === "analysis") return workbook.commands().filter(command =>
    (task.allowChartCreation && command.name === "createChart")
    || (task.allowReportCreation && command.name === "createSummaryReport")
    || (task.allowForecastCreation && command.name === "createForecastReport"));
  if (task.kind === "split") return workbook.commands().filter(command => command.name === "splitTextToColumns").map(command => ({
    ...command, params: Type.Union([reviewedSplit, command.params]),
    description: command.description + " In this task, you can stage the exact preview using only its previewRef as params."
  }));
  return workbook.commands().filter(command => command.name === "setCells").map(command => ({ ...command, params: fillParameters,
    description: "Fill currently blank cells with typed literal values. Use {value} for a single cell or a cells matrix for a fully blank rectangle. For gaps or existing samples, use separate targets. Keep identifier zeros by using text. Read the reference and destination before writing. All results wait for approval." }));
}

/** @param workbook - Current canonical sheet at the captured revision. @param task - Accepted scopes.
 * @param commands - Already schema-validated native commands. @param request - Owning request and its validated previews.
 * @returns Commands checked against and bound to the scope accepted by the user. */
export function scopeWorkbookTaskWrites(workbook: QuireAiWorkbookPort, task: QuireAiWorkbookTask | undefined,
  commands: WorkbookEdit["commands"], request: WorkbookAiRequest): WorkbookEdit["commands"] {
  if (!task) return commands;
  if (task.kind === "wrap") {
    if (commands.some(({ name, target }) => name !== "insertCellLineBreaks" || target === "workbook"
      || !workbookRangeContains(task.source, target))) {
      throw new QuireDocumentSdkError("permission-denied", "Insert line breaks only in literal text cells inside the accepted selection.");
    }
    return commands;
  }
  if (task.kind === "formula") {
    requireWorkbookFormulaTargets(workbook, task.destination, commands);
    return commands;
  }
  if (task.kind === "analysis") {
    for (const command of commands) {
      if (task.allowChartCreation && command.name === "createChart") requireWorkbookAnalysisChartWrite(task.source, command);
      else {
        const report = (command.name === "createSummaryReport" && task.allowReportCreation)
          || (command.name === "createForecastReport" && task.allowForecastCreation);
        if (!report || command.target === "workbook" || !workbookRangeContains(task.source, command.target)) {
          throw new QuireDocumentSdkError("permission-denied", "Use an allowed analysis command with data inside the accepted selection.");
        }
      }
    }
    return commands;
  }
  if (task.kind === "split") {
    const [command] = commands;
    if (commands.length !== 1 || command?.name !== "splitTextToColumns" || command.target === "workbook") {
      throw new QuireDocumentSdkError("permission-denied", "Use one splitTextToColumns operation for the accepted source.");
    }
    const { options, preview } = previewWorkbookTaskSplit(workbook, task, command.target, workbookTaskSplitOptions(request, command.params));
    if (!preview.changedCells) throw new QuireDocumentSdkError("invalid-input", "No text matched the split rule. Preview a different rule before writing.");
    requireBlankOutput(workbook, preview.output);
    return [{ ...command, params: options }];
  }
  for (const command of commands) {
    const range = command.target;
    if (command.name !== "setCells" || range === "workbook" || !workbookRangeContains(task.destination, range)) {
      throw new QuireDocumentSdkError("permission-denied", "Write literal values only inside the accepted fill range.");
    }
    requireBlankOutput(workbook, range);
  }
  return commands;
}

/** @param workbook - Published read authority. @param range - Proposed output rectangle. */
function requireBlankOutput(workbook: QuireAiWorkbookPort, range: WorkbookRange): void {
  if (workbook.mergedRanges?.(range.sheetId, range).length) {
    throw new QuireDocumentSdkError("permission-denied", "Write only to independent cells outside merged ranges.");
  }
  // Published inputs, array results and links establish whether a cell belongs to an existing result.
  for (let row = range.startRow; row <= range.endRow; row++) {
    for (let column = range.startColumn; column <= range.endColumn; column++) {
      const cell = workbook.readCell!({ sheetId: range.sheetId, row, column });
      if (cell.input !== null || cell.spill || cell.hyperlink) {
        const point = formatWorkbookRange({ ...range, startRow: row, endRow: row, startColumn: column, endColumn: column });
        throw new QuireDocumentSdkError("permission-denied", `${point} already has content. Keep it and target only empty cells.`);
      }
    }
  }
}

/** @param task - Accepted scope. @param candidate - Native effects to present before approval. */
export function requireWorkbookTaskCandidate(task: QuireAiWorkbookTask | undefined, candidate: WorkbookCandidate): void {
  if (!task) return;
  if (task.kind === "analysis") {
    const reports = candidate.tableAssemblyEffects ?? [];
    if (reports.some(report => report.kind === "createSummaryReport" ? !task.allowReportCreation
      : report.kind !== "createForecastReport" || !task.allowForecastCreation || !report.forecast)) {
      throw new QuireDocumentSdkError("permission-denied", "This candidate includes a report outside the allowed analysis commands.");
    }
    const charts = requireWorkbookForecastCharts(candidate);
    if ((charts.length && !task.allowChartCreation) || (!charts.length && !reports.length)) {
      throw new QuireDocumentSdkError("permission-denied", "This candidate requires permission to create a chart or a new analysis worksheet.");
    }
    requireWorkbookAnalysisChartCandidate(task.source, charts);
    requireWorkbookAnalysisReportCandidate(task.source, candidate);
    return;
  }
  if (task.kind === "split") return requireWorkbookSplitTaskCandidate(task, candidate);
  const destination = task.kind === "wrap" ? task.source : task.destination;
  if (candidate.structuredTableChanges?.length || candidate.ranges.some(range => !workbookRangeContains(destination, range))) {
    throw new QuireDocumentSdkError("permission-denied", task.kind === "formula"
      ? "The formula proposal must stay in the accepted destination and preserve its table definitions."
      : task.kind === "wrap" ? "The line breaks must stay inside the accepted selection and preserve its table definitions."
      : "The candidate changes positions or table definitions beyond the permitted blank-cell fill.");
  }
}
