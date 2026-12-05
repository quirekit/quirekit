import { WorkbookError } from "../../model/error";
import type { WorkbookExtractedTextTable } from "./types";

/** Maximum number of visible source cells per extraction. */
export const workbookTextTableSourceCellLimit = 24;
/** Maximum combined UTF-16 length of the source strings. */
export const workbookTextTableSourceLimit = 16_000;
/** Maximum number of columns in the reviewed result. */
export const workbookTextTableColumnLimit = 16;
/** Maximum number of data rows in the reviewed result. */
export const workbookTextTableRowLimit = 100;
/** Maximum UTF-16 length of a result field. */
export const workbookTextTableFieldLimit = 2_048;

/** @param headers - User-requested labels or returned headings. @returns Whether the labels fit the result contract. */
export function validWorkbookTextTableHeaders(headers: readonly string[]): boolean {
  return headers.length <= workbookTextTableColumnLimit
    && Array.from(headers).every(value => typeof value === "string" && value.trim() === value && value.length > 0 && value.length <= 80)
    && new Set(headers.map(value => value.toLowerCase())).size === headers.length;
}

/** @returns A diagnostic that does not echo model content. */
function invalidTextTable(): WorkbookError {
  return new WorkbookError("invalid-input", "结果无法组成有效的表格，请调整表头或缩小选区后重试。");
}

/** @param value - Candidate structure from the selected provider. @param texts - Exact reviewed literal sources.
 * @param requested - Headings supplied by the user, if any. @returns Bounded rows suitable for preview. */
export function readWorkbookExtractedTextTable(value: unknown, texts: readonly string[],
  requested: readonly string[]): WorkbookExtractedTextTable {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw invalidTextTable();
  const { headers, rows } = value as Record<string, unknown>;
  if (!Array.isArray(headers) || !headers.length || !validWorkbookTextTableHeaders(headers)
    || requested.length && (requested.length !== headers.length || requested.some((label, index) => label !== headers[index]))
    || !Array.isArray(rows) || !rows.length || rows.length > workbookTextTableRowLimit) throw invalidTextTable();

  // A populated field must be a verbatim excerpt. This also keeps identifiers and formula-shaped text intact.
  const data = Array.from(rows, row => {
    if (!Array.isArray(row) || row.length !== headers.length) throw invalidTextTable();
    const cells = Array.from(row, (field: unknown) => {
      if (field === null) return null;
      if (typeof field !== "string" || !field.trim() || field.length > workbookTextTableFieldLimit
        || !texts.some(text => text.includes(field))) throw invalidTextTable();
      return field;
    });
    if (cells.every(field => field === null)) throw invalidTextTable();
    return cells;
  });
  return { headers: [...headers], rows: data };
}
