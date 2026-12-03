import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, workbookColumns } from "../../model/range";
import { isWorkbookSpreadsheetErrorCode } from "../../model/cell";
import type { WorkbookExternalCell, WorkbookExternalLink } from "./types";

/** Bounds the sparse source data duplicated in a destination workbook. */
export const workbookExternalCacheCells = 50_000;
/** Bounds simultaneously linked source workbooks. */
export const workbookExternalLinkLimit = 32;
/** Bounds linked worksheet directories, independent of the cell budget. */
export const workbookExternalSheetLimit = 512;
const cacheTextBudget = 1024 * 1024;

/** @returns An invalid or unsupported offline cache error. */
function invalid(): WorkbookError {
  return new WorkbookError("invalid-input", "外部工作簿的缓存无效或超出读取限额。");
}

/** @param cache - Detached or externally supplied workbook cache. @returns Validated, immutable source snapshots. */
export function copyWorkbookExternalLinks(cache: readonly WorkbookExternalLink[] = []): readonly WorkbookExternalLink[] {
  if (!Array.isArray(cache) || cache.length > workbookExternalLinkLimit) throw invalid();
  let cells = 0, sheets = 0, text = 0;
  return Object.freeze(cache.map((link: WorkbookExternalLink, index) => {
    if (link?.slot !== index + 1 || typeof link.name !== "string" || !link.name || link.name.length > 255
      || /[\u0000-\u001f/\\]/u.test(link.name) || (link.localFile !== undefined && (link.localFile !== true || !/\.xlsx$/iu.test(link.name)))
      || !Array.isArray(link.sheets) || !link.sheets.length) throw invalid();
    sheets += link.sheets.length;
    if (sheets > workbookExternalSheetLimit) throw invalid();
    const used = new Set<string>();
    return Object.freeze({ slot: link.slot, name: link.name, ...(link.localFile && { localFile: link.localFile }), sheets: Object.freeze(link.sheets.map(sheet => {
      if (typeof sheet?.name !== "string" || !sheet.name || sheet.name.length > 31 || /[\u0000-\u001f[\]]/u.test(sheet.name)
        || used.has(sheet.name.toUpperCase()) || !Array.isArray(sheet.cells)) throw invalid();
      used.add(sheet.name.toUpperCase());
      cells += sheet.cells.length;
      if (cells > workbookExternalCacheCells) throw invalid();
      const occupied = new Set<number>();
      return Object.freeze({ name: sheet.name, cells: Object.freeze(sheet.cells.map((cell: WorkbookExternalCell) => {
        const { row, column, result } = cell;
        validateWorkbookAddress({ row, column });
        const key = row * workbookColumns + column;
        if (occupied.has(key)) throw invalid();
        occupied.add(key);
        if (result?.status === "error" && isWorkbookSpreadsheetErrorCode(result.code)) {
          return Object.freeze({ row, column, result: Object.freeze({ status: result.status, code: result.code }) });
        }
        if (result?.status !== "value") throw invalid();
        const { value } = result;
        if (typeof value === "string") {
          text += value.length;
          if (value.length > 32_767 || text > cacheTextBudget) throw invalid();
        } else if (!(value === null || typeof value === "boolean" || typeof value === "number" && Number.isFinite(value))) throw invalid();
        return Object.freeze({ row, column, result: Object.freeze({ status: result.status, value }) });
      })) });
    })) });
  }));
}
