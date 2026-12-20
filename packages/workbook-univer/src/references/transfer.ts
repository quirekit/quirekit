import type { LexerTreeBuilder } from "@univerjs/engine-formula";
import { formatWorkbookColumn, parseWorkbookColumn, workbookRangeContains, type WorkbookCellMoveFormulaEdit, type WorkbookRange } from "@quirekit/workbook";
import { mapUniverReferences, unsupportedReference } from "./lexer";

const a1 = /^(\$?)([A-Za-z]{1,3})(\$?)([1-9]\d{0,6})$/u;

/** @param value - Lexed A1 endpoint. @returns One cell and its original absolute flags. */
function cell(value: string) {
  const match = a1.exec(value);
  return match && { row: Number(match[4]) - 1, column: parseWorkbookColumn(match[2]!), rowMark: match[3]!, columnMark: match[1]! };
}

/** @param range - Source rectangle. @param row - Zero-based row. @param column - Zero-based column. @returns Containment in that rectangle. */
function contains({ sheetId, ...range }: WorkbookRange, row: number, column: number): boolean {
  return workbookRangeContains({ sheetId, ...range }, { sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column });
}

/** @param name - Worksheet name. @returns Escaped Excel qualifier. */
function qualify(name: string): string { return "'" + name.replaceAll("'", "''") + "'!"; }

/** @param lexer - Native calculation lexer. @param edit - Authored formula and physical source and destination.
 * @returns Expression preserving A1 reference identity during movement. */
export function rewriteUniverCellMoveReferences(lexer: LexerTreeBuilder,
  { formula, ownerName, nextOwnerName, fromName, toName, from, to, includeReference }: WorkbookCellMoveFormulaEdit): string {
  return mapUniverReferences(lexer, formula, reference => {
    const { text, first, second, prefix, secondPrefix, separator, sheet, secondSheet } = reference;
    const owner = sheet ?? ownerName.toUpperCase();
    if (secondSheet !== undefined && secondSheet !== owner) throw unsupportedReference();
    const left = cell(first), right = second === undefined ? left : cell(second);
    const moves = owner === fromName.toUpperCase() && left && right
      && (!includeReference || includeReference(first, second))
      && contains(from, left.row, left.column) && contains(from, right.row, right.column);
    const referenceSheet = moves ? toName.toUpperCase() : owner;
    const crosses = referenceSheet !== nextOwnerName.toUpperCase();
    if (!moves && (prefix || !crosses)) return text;

    /** @param endpoint - Written endpoint. @returns Position after moving its containing reference. */
    function project(endpoint: string): string {
      if (!moves) return endpoint;
      const original = cell(endpoint)!;
      return original.columnMark + formatWorkbookColumn(original.column + to.startColumn - from.startColumn)
        + original.rowMark + (original.row + to.startRow - from.startRow + 1);
    }
    const sheetPrefix = moves ? owner === referenceSheet && prefix ? prefix : crosses || prefix ? qualify(toName) : ""
      : qualify(ownerName);
    const trailingPrefix = secondPrefix && moves && owner !== referenceSheet ? qualify(toName) : secondPrefix;
    const inserted = sheetPrefix + project(first) + (second ? separator + trailingPrefix + project(second) : "");
    return text.replace(text.trim(), () => inserted);
  });
}
