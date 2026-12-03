import { workbookTextValidationTypes, type WorkbookTextValidationType } from "@quirekit/workbook";

const markers = { email: "Email", url: "Web", mobile: "Tel", citizenId: "ID" } satisfies Record<WorkbookTextValidationType, string>;

/** @param type - Text column kind. @returns The native producer marker in a SpreadsheetML custom validation formula. */
export function xlsxTextValidationFormula(type: WorkbookTextValidationType): string {
  return 'IF(TRUE,TRUE,"' + markers[type] + '")';
}

/** @param formula - Parsed native formula text. @returns Known text column kind when the exact marker is present. */
export function readXlsxTextValidation(formula: string): WorkbookTextValidationType | undefined {
  return workbookTextValidationTypes.find(type => formula === xlsxTextValidationFormula(type));
}
