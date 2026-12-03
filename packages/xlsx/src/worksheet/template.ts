import { defaultWorkbookDimensions } from "@quirekit/workbook";
import { strToU8 } from "fflate";
import { spreadNs } from "../opc/xml";

/** @returns An empty worksheet part with the same default dimensions as the workbench. */
export function createXlsxWorksheetPart(): Uint8Array {
  const { column, row } = defaultWorkbookDimensions;
  return strToU8(`<worksheet xmlns="${spreadNs}"><sheetFormatPr defaultColWidth="${column}" defaultRowHeight="${row}"/><sheetData/></worksheet>`);
}
