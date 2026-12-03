import type { WorkbookSnapshot } from "@quirekit/workbook";
import { newXlsxPackage } from "./package/new";
import { writeXlsxPackage } from "./package/write";
import type { XlsxWriteOptions } from "./types";

/**
 * @param snapshot - Authored workbook to save.
 * @param options - Cache access for the saved formulas.
 * @returns New standard XLSX file with editable cells, formulas and worksheets.
 */
export function createXlsx(snapshot: WorkbookSnapshot, options: XlsxWriteOptions = {}): Uint8Array {
  return writeXlsxPackage(newXlsxPackage(snapshot), snapshot, options);
}
