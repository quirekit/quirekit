import { parseWorkbookColumn } from "../../model/range";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { scanWorkbookFormula } from "../tokens";
import type { WorkbookFormulaToken } from "../types";
import { workbookFormulaLexicalScope } from "./lexical-scope";
import { isWorkbookDefinedName } from "./model";
import type { WorkbookDefinedName, WorkbookNameReference } from "./types";

/** @param token - One endpoint around a colon. @returns Whether it can be an Excel column. */
function column(token: WorkbookFormulaToken | undefined): boolean {
  if (token?.kind !== "word" || !/^[A-Z]{1,3}$/iu.test(token.text)) return false;
  try { parseWorkbookColumn(token.text); return true; }
  catch { return false; }
}

/** @param tokens - Formula tokens. @param index - Index of a possible name. @returns An Excel whole-column reference takes precedence. */
function isColumnRange(tokens: readonly WorkbookFormulaToken[], index: number): boolean {
  if (!column(tokens[index])) return false;
  const prior = index - (tokens[index - 1]?.text === "$" ? 2 : 1);
  const later = index + 2 + (tokens[index + 2]?.text === "$" ? 1 : 0);
  return tokens[index + 1]?.text === ":" && column(tokens[later])
    || tokens[prior]?.text === ":" && column(tokens[prior - 1]);
}

/** @param tokens - Scanned expression. @param index - Position of an identifier.
 * @returns Whether a worksheet, structured reference or cell address owns this word. */
function isReferencePart(tokens: readonly WorkbookFormulaToken[], index: number): boolean {
  const token = tokens[index]!, next = tokens[index + 1];
  return next?.text === "!" || next?.kind === "opaque" && next.text.startsWith("[")
    || next?.text === "$" && next.start === token.end && column(token) && /^\d+$/u.test(tokens[index + 2]?.text ?? "")
    || isColumnRange(tokens, index);
}

/**
 * Converts only lexically bound names. Workbook names in a LET initializer and names
 * outside the call keep their own identity, even if a parameter has the same spelling.
 * @param formula - Cell expression, with or without the initial equals sign.
 * @param target - Native file spelling or the calculation engine's lexical syntax.
 * @returns A separate projection, leaving the authored expression intact.
 */
export function formatWorkbookLocalBindings(formula: string, target: "native" | "expression"): string {
  if (!/(?:LAMBDA|LET)\s*\(/iu.test(formula)) return formula;
  const tokens = [...scanWorkbookFormula(formula)];
  const scope = workbookFormulaLexicalScope(tokens);
  let result = "", read = 0;
  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!, previous = tokens[index - 1]?.text;
    if (token.kind !== "word" || previous === "!" || previous === "$" || isReferencePart(tokens, index)) continue;
    let text = token.text;
    // Univer recognizes binding nodes before it resolves ordinary future-function prefixes.
    if (target === "expression" && tokens[index + 1]?.text === "(" && /^_xlfn\.(?:LAMBDA|LET)$/iu.test(text)) {
      text = text.slice(6);
    } else {
      const bare = text.replace(/^_xlpm\./iu, "");
      if (!scope.declared.has(index) && !scope.locals(index).has(bare.toUpperCase())) continue;
      if (target === "expression") text = bare;
      else if (text === bare && isWorkbookDefinedName(bare)) text = "_xlpm." + bare;
    }
    if (text === token.text) continue;
    result += formula.slice(read, token.start) + text;
    read = token.end;
  }
  return read ? result + formula.slice(read) : formula;
}

/** @param formula - Original Excel formula. @param rewrite - Maps an identifier use to new source when appropriate.
 * @returns Original text with direct name references rewritten. */
export function mapWorkbookNameReferences(formula: string, rewrite: (ref: WorkbookNameReference) => string | undefined): string {
  const tokens = [...scanWorkbookFormula(formula)];
  const lexical = workbookFormulaLexicalScope(tokens);
  let result = "", read = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i]!;
    const next = tokens[i + 1];
    if (token.kind !== "word" || !isWorkbookDefinedName(token.text) || lexical.declared.has(i)
      || next?.text === "(" || isReferencePart(tokens, i)) continue;

    const locals = lexical.locals(i);
    let qualifier: string | undefined, start = token.start;
    if (tokens[i - 1]?.text === "!") {
      const prefix = tokens[i - 2];
      const prior = tokens[i - 3]?.text;
      if (!prefix || prior === ":" || prior === "#" || prior?.startsWith("[")
        || prefix.kind !== "word" && !(prefix.kind === "opaque" && prefix.text.startsWith("'"))) continue;
      qualifier = prefix.kind === "word" ? prefix.text : prefix.text.slice(1, -1).replaceAll("''", "'");
      if (/[\[\]:]/u.test(qualifier)) continue;
      start = prefix.start;
    } else if (locals.has(token.text.toUpperCase()) || tokens[i - 1]?.text === "$") continue;
    const replacement = rewrite({ name: token.text, qualifier, start, nameStart: token.start, end: token.end, locals });
    if (replacement === undefined) continue;
    result += formula.slice(read, start) + replacement;
    read = token.end;
  }
  return read ? result + formula.slice(read) : formula;
}

/** @param names - Canonical definitions. @param sheets - Directory for explicit qualifiers.
 * @returns Scope-aware identifier lookup. */
export function workbookDefinedNameLookup(names: readonly WorkbookDefinedName[], sheets: readonly WorkbookWorksheetIdentity[]) {
  const scopes = new Map<string | undefined, Map<string, WorkbookDefinedName>>();
  const sheetId = new Map(sheets.map(sheet => [sheet.name.toUpperCase(), sheet.id]));
  for (const name of names) {
    const local = scopes.get(name.scopeSheetId) ?? new Map();
    local.set(name.name.toUpperCase(), name);
    scopes.set(name.scopeSheetId, local);
  }
  /** @param name - Identifier from a formula or name box. @param owner - Context for an unqualified use.
   * @param qualifier - Explicit worksheet scope, if supplied. @returns Locally bound or workbook-wide definition. */
  return function resolve(name: string, owner: string, qualifier?: string): WorkbookDefinedName | undefined {
    const spelling = name.toUpperCase();
    if (qualifier !== undefined) {
      const scope = sheetId.get(qualifier.toUpperCase());
      return scope && scopes.get(scope)?.get(spelling) || undefined;
    }
    return scopes.get(owner)?.get(spelling) ?? scopes.get(undefined)?.get(spelling);
  };
}
