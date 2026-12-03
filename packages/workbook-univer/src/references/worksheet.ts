import type { LexerTreeBuilder } from "@univerjs/engine-formula";
import { mapWorkbookNameReferences, type WorkbookWorksheetFormulaChange } from "@quirekit/workbook";
import { mapUniverReferences, unsupportedReference } from "./lexer";

/** @param lexer - Formula lexer compatible with the active calculator. @param formula - Authored formula.
 * @param change - Structural effect. @returns Expression with explicit local sheet targets maintained. */
export function rewriteUniverWorksheetReferences(lexer: LexerTreeBuilder, formula: string, change: WorkbookWorksheetFormulaChange): string {
  const positions = mapUniverReferences(lexer, formula, ({ text, sheet, secondSheet, first, second, separator, secondPrefix }) => {
    if (secondSheet !== undefined && secondSheet !== sheet) throw unsupportedReference();
    if (change.kind === "order" || sheet !== change.from.toUpperCase()) return text;
    if (change.kind === "delete") return text.replace(text.trim(), "#REF!");
    const prefix = "'" + change.to.replaceAll("'", "''") + "'!";
    return text.replace(text.trim(), () => prefix + first + (second === undefined ? "" : separator + (secondPrefix ? prefix : "") + second));
  });
  if (change.kind === "order" || !positions.includes("!")) return positions;
  return mapWorkbookNameReferences(positions, ref => {
    if (ref.qualifier?.toUpperCase() !== change.from.toUpperCase()) return;
    return change.kind === "delete" ? "#REF!" : "'" + change.to.replaceAll("'", "''") + "'!" + ref.name;
  });
}
