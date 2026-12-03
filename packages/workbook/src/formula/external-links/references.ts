import { parseWorkbookRange } from "../../model/range";
import { scanWorkbookFormula } from "../tokens";
import type { WorkbookFormulaToken } from "../types";
import type { WorkbookExternalReference } from "./types";

const sourceAndSheet = /^\[([1-9]\d*)\]([^[\]]+)$/u;
const sourceOnly = /^\[[^[\]]+\]$/u;
const a1 = /^\s*(\$?[A-Z]{1,3}\$?[1-9]\d{0,6}(?::\$?[A-Z]{1,3}\$?[1-9]\d{0,6})?)(?![\p{L}\p{N}\p{M}_.$:[\]!#])/iu;

/** @param token - Formula qualifier. @returns Its literal name with Excel quote escaping removed. */
function qualifierName(token: WorkbookFormulaToken): string {
  return token.text.startsWith("'") && token.text.endsWith("'")
    ? token.text.slice(1, -1).replaceAll("''", "'") : token.text;
}

/**
 * Visits numeric OOXML workbook qualifiers without interpreting quoted literals or table field names.
 * @param formula - Original formula or a native fragment such as a validation expression.
 * @param replace - Replacement for a recognized reference, or undefined to keep its original spelling.
 * @returns The resulting formula and whether every external qualifier was recognized.
 */
export function mapWorkbookExternalReferences(formula: string, replace: (reference: WorkbookExternalReference) => string | undefined) {
  if (!formula.includes("[")) return { formula, complete: true };
  const tokens = [...scanWorkbookFormula(formula)];
  let complete = true;
  let output = "";
  let offset = 0;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    if (token.start < offset || token.kind !== "opaque") continue;
    const following = tokens[index + 1];
    const unquoted = sourceOnly.test(token.text) && following && tokens[index + 2]?.text === "!"
      && (following.kind === "word" || following.text.startsWith("'"));
    const name = unquoted ? token.text + qualifierName(following) : qualifierName(token);
    const bang = tokens[index + (unquoted ? 2 : 1)];
    if (bang?.text !== "!" || !name.includes("[") || token.text.startsWith('"') || token.text.startsWith("{")) continue;
    const source = sourceAndSheet.exec(name);
    const match = a1.exec(formula.slice(bang.end));
    const slot = Number(source?.[1]);
    if (!source || !match || !Number.isSafeInteger(slot)) { complete = false; continue; }
    const address = match[1]!;
    let range;
    try { range = parseWorkbookRange(source[2]!, address); }
    catch { complete = false; continue; }
    const replacement = replace({ slot, range, address });
    if (replacement === undefined) continue;
    output += formula.slice(offset, token.start) + replacement;
    offset = bang.end + match[0].length;
  }
  return { formula: output + formula.slice(offset), complete };
}
