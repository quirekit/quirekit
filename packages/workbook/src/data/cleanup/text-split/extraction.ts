import { WorkbookError } from "../../../model/error";
import { workbookTransactionCellLimit } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookCleanupReader, WorkbookExtractedTextSplit } from "../types";
import type { WorkbookSplitRows } from "./types";

/** @param source - Accepted worksheet source. @param mode - Ordered fields and exact candidates.
 * @param reader - Authored inputs of the reviewed revision. @returns All validated proposals in worksheet order. */
export function readWorkbookExtractedRows(source: WorkbookRange, mode: WorkbookExtractedTextSplit, reader: WorkbookCleanupReader): WorkbookSplitRows {
  const fieldNames = mode.fields.map(name => name.trim());
  if (fieldNames.includes("") || new Set(fieldNames).size !== fieldNames.length) {
    throw new WorkbookError("invalid-input", "Choose distinct nonempty field names.");
  }
  if (mode.records.length * fieldNames.length > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "The extraction exceeds the selected transaction's cell limit.");
  }

  const seen = new Set<number>();
  const rows: WorkbookSplitRows["rows"][number][] = [];
  // Resolve only supplied rows. The worksheet input is the authority for every copied field.
  for (const { row, values } of mode.records) {
    const index = row - 1;
    const label = "Source row " + row;
    if (index < source.startRow || index > source.endRow) throw new WorkbookError("invalid-input", label + " is outside the selected range.");
    if (seen.has(row)) throw new WorkbookError("invalid-input", label + " appears more than once.");
    if (values.length !== fieldNames.length) throw new WorkbookError("invalid-input", label + " requires " + fieldNames.length + " fields.");
    seen.add(row);
    const input = reader.input({ sheetId: source.sheetId, column: source.startColumn, row: index });
    const text = input?.kind === "value" ? input.value : undefined;
    if (typeof text !== "string" || !text.trim()) throw new WorkbookError("invalid-input", label + " must contain literal text.");
    const missing = values.findIndex(value => value !== null && (!value.trim() || !text.includes(value)));
    if (missing !== -1) {
      throw new WorkbookError("invalid-input", label + ", field " + (missing + 1) + " was not found in that cell's original text.");
    }
    if (values.some(value => value !== null)) rows.push({ row: index, fields: values });
  }
  rows.sort((a, b) => a.row - b.row);
  return { rows, fieldCount: fieldNames.length, fieldNames };
}
