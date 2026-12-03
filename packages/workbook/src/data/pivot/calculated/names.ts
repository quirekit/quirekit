import { scanWorkbookFormula } from "../../../formula/tokens";
import type { WorkbookPivotCalculatedField } from "./types";

/** Native error constants are scanned as one operand even when they contain punctuation. */
export const pivotFormulaErrorPattern = /^#(?:DIV\/0!|N\/A|NAME\?|NULL!|NUM!|REF!|VALUE!)(?![\p{L}\p{N}\p{M}_.])/iu;

/** @param fields - Actual source captions. @param calculations - Native formula definitions.
 * @returns Canonical field names used by value offsets. */
export function workbookPivotFieldNames(fields: readonly string[], calculations: readonly WorkbookPivotCalculatedField[] | undefined): readonly string[] {
  return calculations?.length ? [...fields, ...calculations.map(({ name }) => name)] : fields;
}

/** @param token - Formula operand. @returns Its unescaped field name, if the operand can name a field. */
export function workbookPivotReferenceName(token: string): string | undefined {
  if (/^'(?:[^']|'')*'$/u.test(token)) return token.slice(1, -1).replaceAll("''", "'");
  if (/^[\p{L}_][\p{L}\p{N}\p{M}_.]*$/u.test(token) && !/^(TRUE|FALSE)$/iu.test(token)) return token;
}

/** @param name - Actual caption. @returns Native formula operand, quoting punctuation, whitespace and numeric names. */
export function formatWorkbookPivotReference(name: string): string {
  return /^[\p{L}_][\p{L}\p{M}_]*$/u.test(name) && !/^(TRUE|FALSE)$/iu.test(name)
    ? name : "'" + name.replaceAll("'", "''") + "'";
}

/** @param formula - Current formula, which may be an unfinished draft.
 * @param names - Replacement names indexed by the uppercase old caption.
 * @returns Formula with only operand tokens renamed. */
export function renameWorkbookPivotReferences(formula: string, names: ReadonlyMap<string, string>): string {
  if (!names.size) return formula;
  const tokens = [...scanWorkbookFormula(formula)];
  let updated = "", start = 0, errorEnd = 0;
  tokens.forEach((token, index) => {
    if (token.text === "#") errorEnd = token.start + (pivotFormulaErrorPattern.exec(formula.slice(token.start))?.[0].length ?? 0);
    if (token.start < errorEnd) return;
    const caption = tokens[index + 1]?.text === "(" ? undefined : workbookPivotReferenceName(token.text);
    const replacement = caption === undefined ? undefined : names.get(caption.toUpperCase());
    if (replacement === undefined) return;
    updated += formula.slice(start, token.start) + formatWorkbookPivotReference(replacement);
    start = token.end;
  });
  return updated + formula.slice(start);
}
