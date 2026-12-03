import { workbookCellTextLimit } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookAddress, WorkbookCellResult, WorkbookRange } from "../../../model/types";
import { indexWorkbookMerges } from "../../../presentation/merge/model";
import { createWorkbookTableNames } from "../names";
import { workbookTableOutput } from "../output";
import type { WorkbookTableDatum, WorkbookTablePlan, WorkbookTableReader, WorkbookUniqueValuesOptions } from "../types";

/** @param result - Scalar content of a cell. @param address - Position in the bounded selection.
 * @param reader - Formatting authority. @returns Logical display text, including error codes. */
function displayedText(result: WorkbookCellResult, address: WorkbookAddress, reader: WorkbookTableReader): string {
  if (result.status === "error") return result.code;
  if (result.status !== "value") {
    throw new WorkbookError("calculation-unavailable", "Calculate the selected formulas before extracting their displayed values.");
  }
  if (result.value === null) return "";
  if (typeof result.value === "boolean") return result.value ? "TRUE" : "FALSE";
  const format = reader.format(address)?.numberFormat;
  const text = reader.formatResult(result, format);
  if (text !== undefined) return text;
  if (format && format.toLowerCase() !== "general") {
    throw new WorkbookError("command-unavailable", "Extracting formatted values requires a workbook number formatter.");
  }
  return String(result.value);
}

/** @param range - Bounded, validated source rectangle. @param options - Output worksheet name and heading.
 * @param reader - Data and presentation authority. @returns One literal text column and its bounded preview. */
export function planWorkbookUniqueValues(range: WorkbookRange, options: WorkbookUniqueValuesOptions, reader: WorkbookTableReader): WorkbookTablePlan {
  const merges = indexWorkbookMerges(range.sheetId, reader.mergedRanges(range));
  const values = new Set<string>();
  let skippedRows = 0, errorValues = 0;
  // A single traversal establishes stable first occurrences across columns. Covered cells have no display of their own.
  for (let row = range.startRow; row <= range.endRow; row++) {
    let empty = true;
    for (let column = range.startColumn; column <= range.endColumn; column++) {
      const address = { sheetId: range.sheetId, row, column };
      if (merges.covered(address) || reader.input(address)?.kind === "image") continue;
      const label = reader.hyperlinkLabel(address);
      const result: WorkbookCellResult = label ? { status: "value", value: label } : reader.result(address);
      const text = label || displayedText(result, address, reader);
      if (text === "") continue;
      if (text.length > workbookCellTextLimit) {
        throw new WorkbookError("resource-limit", "One displayed value exceeds the maximum text length of a spreadsheet cell.");
      }
      empty = false;
      if (result.status === "error" && !values.has(text)) errorValues++;
      values.add(text);
    }
    if (empty) skippedRows++;
  }
  if (values.size + 1 > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "The extracted values and their heading exceed the output cell limit.");
  }
  const outputs = values.size ? [workbookTableOutput({
    name: createWorkbookTableNames(reader.worksheets().map(sheet => sheet.name))(options.name ?? "唯一值")
  }, Array.from([options.label ?? "唯一值", ...values], (value): WorkbookTableDatum[] => [{ value: { status: "value", value } }]), 1, 1)] : [];
  return { outputs, preview: Object.freeze({
    kind: "extractUniqueValues", sources: Object.freeze([Object.freeze({ ...range })]),
    outputs: Object.freeze(outputs.map(output => output.preview)), dataRows: values.size, skippedRows, collisions: 0, errorValues
  }) };
}
