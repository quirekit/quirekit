import { v4 as uuidv4 } from "uuid";
import type { WorkbookStoredFormulaResult } from "../../formula/results/types";
import type { WorkbookSnapshot, WorkbookStoredCell } from "../../model/types";
import { WorkbookError } from "../../model/error";
import type { WorkbookStoredFormat } from "../../presentation/types";
import { projectWorkbookTableCells } from "./cells";
import { workbookTableOutputChart } from "./chart";
import { copyWorkbookRectangle } from "./copy/rectangle";
import type { WorkbookTableCopySource } from "./copy/types";
import { planWorkbookTableAssembly } from "./plan";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookTableAssemblyAction, WorkbookTableReader } from "./types";

/** @param target - Selection for a grouped split. @param request - Planned organization options.
 * @param reader - Read authority for the current workbook. @param source - Native metadata of copied worksheets.
 * @returns Independent workbooks with values and attachments supported by the selected export. */
export function copyWorkbookTableResults(target: WorkbookRange, request: WorkbookTableAssemblyAction,
  reader: WorkbookTableReader, source: WorkbookTableCopySource): readonly WorkbookSnapshot[] {
  if (request.kind === "reconcileTables") {
    throw new WorkbookError("command-unavailable", "Generate both linked reconciliation worksheets before downloading the workbook.");
  }
  if (request.kind === "remergeTables") throw new WorkbookError("command-unavailable", "Refresh the generated worksheet before downloading the workbook.");
  if (request.kind === "mergeTables" && request.options.autoRefresh) {
    throw new WorkbookError("invalid-input", "Automatic refresh requires a result worksheet in the source workbook.");
  }
  const action: Exclude<WorkbookTableAssemblyAction, { kind: "reconcileTables" | "remergeTables" }> = request.kind === "mergeTables"
    ? { ...request, options: { ...request.options, contents: "values",
      destination: request.options.destination?.kind === "sheet" ? request.options.destination : { kind: "sheet" } } }
    : request.kind === "splitTable" ? { ...request, options: { ...request.options, contents: "values" } }
      : request.kind === "createSummaryReport" ? { ...request, options: { ...request.options, contents: "values" } } : request;
  const { preview, outputs } = planWorkbookTableAssembly(target, action, reader);
  const retainFormats = !("copyFormats" in action.options) || action.options.copyFormats !== false;
  if (action.kind === "copyWorksheetTables") {
    return outputs.map((output, index) => copyWorkbookRectangle(output, preview.sources[index]!, reader, source, retainFormats));
  }
  return outputs.map(output => {
    const name = output.preview.name;
    const id = uuidv4();
    const cells: WorkbookStoredCell[] = [], formats: WorkbookStoredFormat[] = [];
    const formulaResults: WorkbookStoredFormulaResult[] = [];
    projectWorkbookTableCells(output, reader, false, retainFormats, (row, column, input, format) => {
      if (input) cells.push({ row, column, input });
      if (format) formats.push({ row, column, format });
      if (input?.kind === "formula") {
        const result = output.rows[row]![column]!.value;
        if (result.status === "error") formulaResults.push({ sheetId: id, row, column, result });
        else if (result.value !== null) formulaResults.push({ sheetId: id, row, column, result: { status: "value", value: result.value } });
      }
    });
    const chart = workbookTableOutputChart(output, id);
    return { version: 1, id: uuidv4(), revision: 0, name, dateSystem: reader.dateSystem,
      ...(formulaResults.length && { formulaResults }),
      ...(chart && { charts: [chart] }),
      sheets: [{ id, name, cells, ...(formats.length && { formats }) }] };
  });
}
