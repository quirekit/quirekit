import { workbookAiFormulaKind } from "./external-ai/names";
import type { WorkbookFormulaToken } from "./types";

/**
 * @param formula - Formula input, which may be incomplete.
 * @param start - Offset of the opening quote.
 * @returns End of the quoted text, respecting doubled quotes and an unfinished draft.
 */
function quotedEnd(formula: string, start: number): number {
  const quote = formula[start]!;
  for (let offset = start + 1; offset < formula.length; offset++) {
    if (formula[offset] !== quote) continue;
    if (formula[offset + 1] !== quote) return offset + 1;
    offset++;
  }
  return formula.length;
}

/**
 * @param formula - Formula input containing a structured reference, external book, or array constant.
 * @param start - Offset of its opening delimiter.
 * @param opening - Delimiter that can nest.
 * @param closing - Matching delimiter.
 * @returns End of the reference or constant, including its closing delimiter if present.
 */
function enclosedEnd(formula: string, start: number, opening: string, closing: string): number {
  let depth = 1;
  for (let offset = start + 1; offset < formula.length; offset++) {
    const char = formula[offset]!;
    if (opening === "[" && char === "'" && /[\[\]#@']/u.test(formula[offset + 1] ?? "")) { offset++; continue; }
    if (opening === "{" && char === '"') { offset = quotedEnd(formula, offset) - 1; continue; }
    if (char === opening) depth++;
    if (char === closing && --depth === 0) return offset + 1;
  }
  return formula.length;
}

/**
 * Scans call and argument punctuation without evaluating input or resolving references.
 * @param formula - Authored formula or a partially typed draft.
 * @returns Ordered spans. Whitespace is skipped and quoted or bracketed content stays opaque.
 */
export function* scanWorkbookFormula(formula: string): IterableIterator<WorkbookFormulaToken> {
  const word = /[\p{L}\p{N}\p{M}_.\\]+/uy;
  for (let start = 0; start < formula.length;) {
    const char = formula[start]!;
    if (/\s/u.test(char)) { start++; continue; }
    word.lastIndex = start;
    const identifier = word.exec(formula)?.[0];
    let kind: WorkbookFormulaToken["kind"] = "symbol";
    let end = start + 1;
    if (identifier) { kind = "word"; end = start + identifier.length; }
    else if (char === '"' || char === "'") { kind = "opaque"; end = quotedEnd(formula, start); }
    else if (char === "[" || char === "{") {
      kind = "opaque";
      end = enclosedEnd(formula, start, char, char === "[" ? "]" : "}");
    }
    yield { kind, text: formula.slice(start, end), start, end };
    start = end;
  }
}

/** @param identifier - A call token, possibly wrapped by XLSX. @returns Canonical lookup key. */
export function workbookFormulaFunctionName(identifier: string): string {
  return identifier.replace(/^(?:_xlfn\.)?(?:_xlws\.)?/iu, "").toUpperCase();
}

/** @param formula - Original spreadsheet expression. @returns Whether a QuireKit or WPS AI function participates in it. */
export function usesWorkbookExternalAiFunction(formula: string): boolean {
  if (!/(?:WPSAI|QUIREAI)/iu.test(formula)) return false;
  let service = false;
  for (const token of scanWorkbookFormula(formula)) {
    if (service && token.text === "(") return true;
    service = token.kind === "word" && workbookAiFormulaKind(token.text) !== undefined;
  }
  return false;
}

/** @param formula - Authored Excel input. @returns Whether an external workbook qualifies a reference. */
export function hasWorkbookExternalReference(formula: string): boolean {
  if (!formula.includes("[")) return false;
  const tokens = [...scanWorkbookFormula(formula)];
  return tokens.some((token, index) => {
    if (token.kind !== "opaque") return false;
    const next = tokens[index + 1];
    if (token.text.startsWith("'")) return next?.text === "!" && /\[[^\]]+\]/u.test(token.text);
    if (!token.text.startsWith("[")) return false;
    return next?.text === "!" || (next?.kind === "word" || next?.text.startsWith("'") === true) && tokens[index + 2]?.text === "!";
  });
}
