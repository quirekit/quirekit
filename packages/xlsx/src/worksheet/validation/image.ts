import { formatWorkbookColumn, type WorkbookRange } from "@quirekit/workbook";

/** @param range - Region controlled by a local image column rule. @returns Native custom validation with the WPS image marker. */
export function xlsxImageValidationFormula(range: WorkbookRange): string {
  const anchor = formatWorkbookColumn(range.startColumn) + (range.startRow + 1);
  return 'IF(TRUE,LEFT(' + anchor + ',9)="=DISPIMG(","DispImg")';
}
