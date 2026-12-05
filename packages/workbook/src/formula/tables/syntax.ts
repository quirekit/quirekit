import { scanWorkbookFormula } from "../tokens";
import type { WorkbookTableColumnSelector, WorkbookTableSection, WorkbookTableSelectors } from "./types";

const sections = new Map<string, WorkbookTableSection>([
  ["#ALL", "all"], ["#HEADERS", "headers"], ["#DATA", "data"], ["#TOTALS", "totals"], ["#THIS ROW", "row"]
]);

/** @param input - Text within one bracket pair. @param start - Offset of the first character.
 * @param nested - Whether another bracket pair encloses the column. @returns The decoded header and its replacement span. */
function column(input: string, start: number, nested: boolean): WorkbookTableColumnSelector {
  return { name: input.replace(/'([\[\]#@'])/gu, "$1"), start, end: start + input.length, nested };
}

/** @param token - Complete bracketed portion of a structured reference. @returns Its supported item and column specifiers. */
export function readWorkbookTableSelectors(token: string): WorkbookTableSelectors | undefined {
  if (!token.startsWith("[") || !token.endsWith("]")) return;
  const currentRow = token.startsWith("[@");
  const offset = currentRow ? 2 : 1;
  const source = token.slice(offset, -1);
  const selection: WorkbookTableSection[] = currentRow ? ["row"] : [];
  if (!source.trimStart().startsWith("[")) {
    const section = sections.get(source.trim().toUpperCase());
    if (section) return currentRow ? undefined : { sections: [section] };
    if (source.startsWith("#")) return;
    return { sections: currentRow ? selection : ["data"], ...(source && { first: column(source, offset, false) }) };
  }
  // Inner brackets protect literal commas and colons in headers. Only the outer separators select items.
  const items = [...scanWorkbookFormula(source)];
  let first: WorkbookTableColumnSelector | undefined, last: WorkbookTableColumnSelector | undefined;
  for (let index = 0; index < items.length; index += 2) {
    const item = items[index]!;
    if (!item.text.startsWith("[") || !item.text.endsWith("]")) return;
    const text = item.text.slice(1, -1);
    const section = sections.get(text.trim().toUpperCase());
    const previous = items[index - 1]?.text;
    if (previous !== undefined && previous !== "," && previous !== ":") return;
    if (section) {
      if (currentRow || first !== undefined || previous === ":" || selection.includes(section)) return;
      selection.push(section);
    } else if (text.startsWith("#") || !text) return;
    else if (first === undefined && previous !== ":") first = column(text, offset + item.start + 1, true);
    else if (previous === ":" && last === undefined) last = column(text, offset + item.start + 1, true);
    else return;
  }
  if (items.length % 2 === 0 || selection.length > 1 && (selection.includes("row") || selection.includes("all"))) return;
  return { sections: selection.length ? selection : ["data"], first, last };
}

/** @param name - New literal heading. @param selector - Span to replace. @returns Spreadsheet formula text inside that span. */
export function formatWorkbookTableColumn(name: string, selector: Pick<WorkbookTableColumnSelector, "nested">): string {
  const escaped = name.replace(/[\[\]#@']/gu, "'$&");
  // A bare specifier can keep plain words and spaces. Protect punctuation with its own brackets.
  return !selector.nested && (/[^\p{L}\p{M}\p{N} ]/u.test(name) || name.trim() !== name) ? `[${escaped}]` : escaped;
}

/** @param formula - Cell formula or row-adjusted template. @param tableName - Its native table.
 * @returns A comparison key that recognizes equivalent spellings of the table's own references. */
export function workbookOwnedTableFormulaKey(formula: string, tableName: string): string {
  const tokens = [...scanWorkbookFormula(formula)];
  const parts: unknown[] = [];
  const name = tableName.toUpperCase();
  let cursor = 0;
  for (const [index, token] of tokens.entries()) {
    if (token.kind !== "opaque" || !token.text.startsWith("[")) continue;
    const previous = tokens[index - 1], following = tokens[index + 1];
    const qualified = previous?.kind === "word" && previous.end === token.start;
    if (qualified && previous.text.toUpperCase() !== name || (qualified ? tokens[index - 2] : previous)?.text === "!"
      || following?.text === "!" || tokens[index + 2]?.text === "!" || following?.start === token.end && following.kind === "word") continue;
    const selection = readWorkbookTableSelectors(token.text);
    if (!selection) continue;
    // Keep item selectors and literal formula text distinct even when they currently resolve to the same cell.
    parts.push(formula.slice(cursor, qualified ? previous.start : token.start),
      [selection.sections, selection.first?.name.toUpperCase(), selection.last?.name.toUpperCase()]);
    cursor = token.end;
  }
  parts.push(formula.slice(cursor));
  return JSON.stringify(parts);
}

/** @param formula - Authored formula, possibly mixing A1 and structured references.
 * @param rewrite - Formula host's positional reference rewriter.
 * @returns Formula with structured bindings preserved and its positional references remapped. */
export function rewriteWorkbookTableLaneFormula(formula: string, rewrite: (formula: string) => string): string {
  if (!formula.includes("[")) return rewrite(formula);
  const tokens = [...scanWorkbookFormula(formula)];
  const references: string[] = [];
  let prefix = "_quire_table_ref_";
  while (formula.includes(prefix)) prefix += "_";
  let cursor = 0, masked = "";
  // The table's data, headings and columns stay in place. Hide their dynamic bindings from the A1 lexer.
  for (const [index, token] of tokens.entries()) {
    if (token.kind !== "opaque" || !token.text.startsWith("[") || !readWorkbookTableSelectors(token.text)) continue;
    const previous = tokens[index - 1], following = tokens[index + 1];
    const qualified = previous?.kind === "word" && previous.end === token.start;
    // Leave external and sheet-qualified syntax to the calculation host's normal validation.
    if ((qualified ? tokens[index - 2] : previous)?.text === "!" || following?.text === "!"
      || tokens[index + 2]?.text === "!" || following?.start === token.end && following.kind === "word") continue;
    const start = qualified ? previous.start : token.start;
    masked += `${formula.slice(cursor, start)}"${prefix}${references.length}"`;
    references.push(formula.slice(start, token.end));
    cursor = token.end;
  }
  if (!references.length) return rewrite(formula);
  return rewrite(masked + formula.slice(cursor)).replace(new RegExp(`"${prefix}(\\d+)"`, "gu"),
    (_, index: string) => references[Number(index)]!);
}
