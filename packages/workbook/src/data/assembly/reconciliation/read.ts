import { workbookLiteralResult } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { parseWorkbookColumn } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookTableReader, WorkbookTableValue } from "../types";
import { reconciliationAmount } from "./amount";
import type { WorkbookReconciliationColumns, WorkbookReconciliationRecord } from "./types";

const blank: WorkbookTableValue = { status: "value", value: null };

/** @param result - Candidate identity as a typed workbook scalar. @returns Exact typed comparison key or null. */
function identifier(result: WorkbookTableValue): string | null {
  if (result.status !== "value") return null;
  const value = result.value;
  return typeof value === "number" || typeof value === "string" && value.trim().length ? JSON.stringify(value) : null;
}

/** @param value - Source currency scalar. @returns Normalized ASCII currency code, or null. */
function currencyCode(value: WorkbookTableValue): string | null {
  if (value.status !== "value" || typeof value.value !== "string") return null;
  const code = value.value.trim();
  return /^[A-Za-z]{3}$/u.test(code) ? code.toUpperCase() : null;
}

/** @param range - Source rectangle. @param columns - Explicit field mapping. @param headers - Number of leading title rows.
 * @param decimals - Fixed amount precision. @param includeHidden - Whether filtered and hidden records participate.
 * @param reader - Read authority for this revision. @returns Typed records and count of skipped rows. */
export function readWorkbookReconciliation(range: WorkbookRange, columns: WorkbookReconciliationColumns, headers: number,
  decimals: number, includeHidden: boolean, reader: WorkbookTableReader
): { records: WorkbookReconciliationRecord[]; skipped: number } {
  if (headers > range.endRow - range.startRow + 1) throw new WorkbookError("invalid-input", "The header rows exceed the selected source range.");
  /** @param letters - Absolute column in the source. @returns Its checked index or undefined for an omitted field. */
  function index(letters: string | undefined): number | undefined {
    if (letters === undefined) return;
    const column = parseWorkbookColumn(letters);
    if (column < range.startColumn || column > range.endColumn) throw new WorkbookError("invalid-input", "A reconciliation column is outside its source range.");
    return column;
  }
  const keyColumn = index(columns.key)!, amountColumn = index(columns.amount)!;
  const idColumn = index(columns.id), currencyColumn = index(columns.currency);

  const records: WorkbookReconciliationRecord[] = [];
  let skipped = 0;
  for (let row = range.startRow + headers; row <= range.endRow; row++) {
    if (!includeHidden && reader.hidden(range.sheetId, row)) { skipped++; continue; }
    let hasInput = false;
    /** @param column - Checked source column. @returns Its scalar result in this row. */
    function read(column: number | undefined): WorkbookTableValue {
      if (column === undefined) return blank;
      const address = { sheetId: range.sheetId, row, column };
      const input = reader.input(address);
      hasInput ||= input !== null;
      const value = input?.kind === "formula" ? reader.result(address) : workbookLiteralResult(input);
      if (value.status !== "value" && value.status !== "error") {
        throw new WorkbookError("calculation-unavailable", "Calculate the mapped source cells before reconciling.");
      }
      return value;
    }

    const key = read(keyColumn), amount = read(amountColumn), id = read(idColumn), currency = read(currencyColumn);
    if (!hasInput) { skipped++; continue; }
    const typedKey = identifier(key), code = currencyCode(currency);
    records.push({ source: { sheetId: range.sheetId, row, column: idColumn ?? keyColumn }, key, currency, code, id, amount,
      match: typedKey !== null && (currencyColumn === undefined || code !== null) ? JSON.stringify([typedKey, code]) : null,
      transaction: identifier(id), units: amount.status === "value" ? reconciliationAmount(amount.value, decimals) : null });
  }
  return { records, skipped };
}
