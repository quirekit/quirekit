import { sameWorkbookCell } from "../../model/cell";
import { workbookDateSerial } from "../../model/date";
import { WorkbookError } from "../../model/error";
import { parseWorkbookInput } from "../../model/input";
import { parseWorkbookRange, validateWorkbookRange, workbookRangeSize, workbookRangesOverlap, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAddress, WorkbookRange } from "../../model/types";
import { workbookNumberTextParser } from "./numbers";
import { readWorkbookSplitRows, workbookSplitSourceError } from "./text-split/rows";
import type { WorkbookCleanupReader, WorkbookCleanupWrite, WorkbookSplitColumnType, WorkbookSplitPreview, WorkbookTextSplitOptions } from "./types";

/** @param raw - Calendar text. @param type - Explicit order. @param system - Workbook date system. @returns Native serial. */
function parseDate(raw: string, type: WorkbookSplitColumnType, system: WorkbookCleanupReader["dateSystem"]): number {
  const date = /^(\d{1,4})([-/.])(\d{1,2})\2(\d{1,4})$/u.exec(raw.trim());
  if (!date) return NaN;
  const parts = [date[1]!, date[3]!, date[4]!];
  const year = parts[type === "dateYmd" ? 0 : 2]!;
  if (year.length !== 4) return NaN;
  const month = parts[type === "dateMdy" ? 0 : 1]!;
  const day = parts[type === "dateYmd" ? 2 : type === "dateDmy" ? 0 : 1]!;
  if (month.length > 2 || day.length > 2) return NaN;
  return workbookDateSerial(Number(year), Number(month), Number(day), system);
}

/** @param address - Actual target of this value. @param raw - One extracted field. @param type - Column mapping.
 * @param parseNumber - Requested number spelling. @param system - Date epoch.
 * @returns Literal workbook input with native date formatting when requested. */
function fieldWrite(address: WorkbookAddress, raw: string | null, type: WorkbookSplitColumnType,
  parseNumber: ReturnType<typeof workbookNumberTextParser>, system: WorkbookCleanupReader["dateSystem"]
): WorkbookCleanupWrite {
  if (raw === null) return { address, input: null };
  if (raw === "" || type === "text") return { address, input: { kind: "value", value: raw } };
  if (type === "dateYmd" || type === "dateMdy" || type === "dateDmy") {
    const value = parseDate(raw, type, system);
    if (!Number.isFinite(value)) throw new WorkbookError("invalid-input", "The field is not a date in the selected order.");
    return { address, input: { kind: "value", value }, format: { numberFormat: "yyyy-mm-dd" } };
  }
  const number = parseNumber(raw);
  if (number.kind === "value") return { address, input: { kind: "value", value: number.value } };
  if (type === "number") throw new WorkbookError("invalid-input", "The field cannot be stored as a number with the selected spelling and precision.");
  const literal = parseWorkbookInput(raw);
  const value = literal?.kind === "value" && typeof literal.value === "boolean" ? literal.value : raw;
  return { address, input: { kind: "value", value } };
}

/** @param source - One selected source column. @param options - Field extraction and destination.
 * @param reader - Committed or overlaid values. @returns Complete conversions and a bounded preview. */
export function planWorkbookSplit(source: WorkbookRange, options: WorkbookTextSplitOptions, reader: WorkbookCleanupReader) {
  const { sheetId, startRow, endRow, startColumn, endColumn } = source;
  const extracted = options.mode.type === "extract";
  if (startColumn !== endColumn) throw new WorkbookError("invalid-input", "Select a single source column for Text to Columns.");
  if (reader.intersectsMerge(source)) throw new WorkbookError("command-unavailable", "Split any merged cells in the source column first.");
  if (extracted && !options.destination) throw new WorkbookError("invalid-input", "Choose a destination outside the source range for extracted text.");
  const anchor = options.destination
    ? parseWorkbookRange(options.destination.sheetId ?? sheetId, options.destination.cell.trim())
    : { ...source, endRow: startRow };
  reader.sheetName(anchor.sheetId);
  if (anchor.startRow !== anchor.endRow || anchor.startColumn !== anchor.endColumn) {
    throw new WorkbookError("invalid-input", "Choose one destination cell.");
  }

  const { rows, fieldCount, detectedDelimiters, fieldNames } = readWorkbookSplitRows(source, options.mode, reader);
  const types = new Map(options.columns?.map(({ column, type }) => [column, type]));
  if (types.size !== (options.columns?.length ?? 0)) throw new WorkbookError("invalid-input", "Choose one type for each source field.");
  if (extracted && [...types.keys()].some(column => column >= fieldCount)) {
    throw new WorkbookError("invalid-input", "Choose types for the defined extraction fields.");
  }
  const columns = Array.from({ length: fieldCount }, (_, index) => index).filter(index => types.get(index) !== "skip");
  if (fieldCount && !columns.length) throw new WorkbookError("invalid-input", "Keep at least one output field.");
  const maxColumns = options.destination?.maxColumns;
  if (maxColumns !== undefined && columns.length > maxColumns) {
    throw new WorkbookError("invalid-input", "The split needs " + columns.length + " output columns. Choose a wider destination or skip unneeded fields.");
  }
  const height = endRow - startRow + 1;
  const output = { ...anchor, endRow: anchor.startRow + height - 1, endColumn: anchor.startColumn + Math.max(columns.length, 1) - 1 };
  validateWorkbookRange(output);
  if (workbookRangeSize(output) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "The split destination exceeds the selected transaction's cell limit.");
  }
  const inPlace = sheetId === output.sheetId && startRow === output.startRow && startColumn === output.startColumn;
  if ((extracted || !inPlace) && workbookRangesOverlap(source, output)) {
    throw new WorkbookError("invalid-input", extracted ? "Choose a destination outside the source range for extracted text."
      : "Choose the source's first cell or a destination outside the source range.");
  }
  if (rows.length && reader.intersectsMerge(output)) throw new WorkbookError("command-unavailable", "Split merged cells in the destination first.");

  const parseNumber = workbookNumberTextParser(options.numbers);
  const writes: WorkbookCleanupWrite[] = [];
  const sample: WorkbookSplitPreview["sample"][number][] = [], occupied: WorkbookAddress[] = [];
  let collisions = 0;
  for (const { row, fields } of rows) {
    const outputRow = output.startRow + row - startRow;
    const values: WorkbookSplitPreview["sample"][number]["values"][number][] = [];
    for (const [offset, column] of columns.entries()) {
      if (column >= fields.length) break;
      const address = { sheetId: output.sheetId, row: outputRow, column: output.startColumn + offset };
      let write: WorkbookCleanupWrite;
      try { write = fieldWrite(address, fields[column]!, types.get(column) ?? "auto", parseNumber, reader.dateSystem); }
      catch (error) {
        throw workbookSplitSourceError(row, startColumn, new WorkbookError("invalid-input", `Field ${column + 1}. ${(error as Error).message}`, { cause: error }));
      }
      const value = write.input?.kind === "value" ? write.input.value : null;
      if (sample.length < 12 && values.length < 32) values.push(typeof value === "string" ? value.slice(0, 300) : value);
      const prior = reader.input(address);
      if (sameWorkbookCell(prior, write.input) && !write.format) continue;
      if (prior !== null && (!inPlace || offset !== 0)) {
        collisions++;
        if (occupied.length < 12) occupied.push(address);
      }
      writes.push(write);
    }
    if (sample.length < 12) sample.push({ row, values });
  }
  const preview: WorkbookSplitPreview = { kind: "splitTextToColumns", source, output, fieldCount, columns, collisions, occupied, sample,
    changedCells: writes.length, splitRows: rows.length, skippedRows: height - rows.length,
    ...(detectedDelimiters && { detectedDelimiters }), ...(fieldNames && { fieldNames: columns.map(column => fieldNames[column]!) }) };
  return { preview, writes };
}
