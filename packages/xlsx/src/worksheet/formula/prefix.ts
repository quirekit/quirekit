import { formatWorkbookLocalBindings, formatWorkbookSpillReferences, scanWorkbookFormula, type WorkbookFormulaToken } from "@quirekit/workbook";
import { xlsxFutureFunctions, xlsxWorksheetFutureFunctions } from "./functions";

/**
 * @param formula - Cell formula body, without its leading equals sign.
 * @returns Native OOXML spelling of local parameters and unqualified future calls.
 */
export function prefixXlsxFormulaFunctions(formula: string): string {
  const source = formatWorkbookLocalBindings(formatWorkbookSpillReferences(formula, "function").formula, "native");
  let previous: WorkbookFormulaToken | undefined;
  let qualifier: WorkbookFormulaToken | undefined;
  let next = "";
  let offset = 0;
  for (const token of scanWorkbookFormula(source)) {
    if (token.text === "(" && previous?.kind === "word" && qualifier?.text !== "!") {
      const name = previous.text.toUpperCase();
      const prefix = xlsxWorksheetFutureFunctions.has(name) ? "_xlfn._xlws." : xlsxFutureFunctions.has(name) ? "_xlfn." : "";
      if (prefix) {
        next += source.slice(offset, previous.start) + prefix;
        offset = previous.start;
      }
    }
    qualifier = previous;
    previous = token;
  }
  return next + source.slice(offset);
}
