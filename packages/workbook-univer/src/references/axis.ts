import type { LexerTreeBuilder } from "@univerjs/engine-formula";
import { formatWorkbookColumn, mapWorkbookAxisSpan, mapWorkbookMovedReferenceSpan, parseWorkbookColumn, workbookAxisLength, workbookCellShiftSplice,
  type WorkbookAxisFormulaEdit, type WorkbookAxisMoveFormulaEdit, type WorkbookAxisSpan, type WorkbookAxisSplice, type WorkbookCellShift,
  type WorkbookCellShiftFormulaEdit } from "@quirekit/workbook";
import { mapUniverReferences, unsupportedReference } from "./lexer";
import type { UniverFormulaReference } from "./types";

const coordinate = /^(\$?)([A-Za-z]{1,3})?(\$?[1-9]\d{0,6})?$/u;

/** @param value - A lexical A1 endpoint, local to one worksheet. @returns Its coordinate and original absolute flags. */
function decodeEndpoint(value: string) {
  const [, absoluteColumn, letters, digits] = coordinate.exec(value)!;
  return {
    column: letters === undefined ? undefined : parseWorkbookColumn(letters),
    row: digits === undefined ? undefined : Number(digits.replace("$", "")) - 1,
    columns: letters === undefined ? "" : absoluteColumn + letters,
    rows: digits === undefined ? "" : (letters === undefined ? absoluteColumn : "") + digits
  };
}

/** @param reference - One reference or one contiguous range from the formula lexer. @param ownerName - Sheet containing the formula.
 * @param editedName - Sheet whose coordinates change. @param axis - Row or column endpoints to update.
 * @param map - Resolves the authored interval under the structural operation.
 * @param shift - Rectangle restricting the movement to selected lanes, when applicable.
 * @returns Reference with explicit endpoints relocated while preserving qualifiers and absolute markers. */
function rewriteReference(reference: UniverFormulaReference, ownerName: string, editedName: string, axis: WorkbookAxisSplice["axis"],
  map: (span: WorkbookAxisSpan) => WorkbookAxisSpan | null, shift?: WorkbookCellShift): string {
  const { text, prefix, first: firstRef, second: secondRef, separator, secondPrefix, sheet, secondSheet } = reference;
  const owner = sheet ?? ownerName.toUpperCase();
  if (secondSheet !== undefined && owner !== secondSheet) throw unsupportedReference();
  if (owner !== editedName.toUpperCase()) return text;

  const first = decodeEndpoint(firstRef);
  const second = secondRef === undefined ? first : decodeEndpoint(secondRef);
  if (shift) {
    // Full-axis references and rectangles spanning unmoved lanes keep their authored range.
    if (first.row === undefined || second.row === undefined || first.column === undefined || second.column === undefined) return text;
    const vertical = axis === "row";
    const start = vertical ? shift.startColumn : shift.startRow, end = vertical ? shift.endColumn : shift.endRow;
    const a = vertical ? first.column : first.row, b = vertical ? second.column : second.row;
    if (Math.min(a, b) < start || Math.max(a, b) > end) return text;
  }
  const start = first[axis], end = second[axis];
  if ((start === undefined) !== (end === undefined)) throw unsupportedReference();
  if (start === undefined || end === undefined) return text;
  const lower = Math.min(start, end), upper = Math.max(start, end);
  if (lower === 0 && upper === workbookAxisLength(axis) - 1) return text;
  const span = map({ first: lower, last: upper });
  if (!span) return text.replace(text.trim(), () => (shift ? prefix : "") + "#REF!");
  const { first: left, last: right } = span;
  if (left === lower && right === upper) return text;

  /** @param part - Original coordinate and flags. @param index - Relocated position.
   * @returns Endpoint in its original axis order and reference notation. */
  function encode(part: ReturnType<typeof decodeEndpoint>, index: number): string {
    if (axis === "row") return part.columns + (part.rows.startsWith("$") ? "$" : "") + (index + 1);
    return (part.columns.startsWith("$") ? "$" : "") + formatWorkbookColumn(index) + part.rows;
  }
  const begin = prefix + encode(first, start <= end ? left : right);
  const next = secondRef === undefined ? begin : begin + separator + secondPrefix + encode(second, start <= end ? right : left);
  return text.replace(text.trim(), () => next);
}

/** @param span - Authored interval. @param splice - Insert or delete before the formula is written.
 * @returns An interval spanning all survivors and any interior insertion, or null. */
function remapSplicedReference(span: WorkbookAxisSpan, splice: WorkbookAxisSplice): WorkbookAxisSpan | null {
  const survivors = mapWorkbookAxisSpan(span, splice);
  return survivors.length ? { first: survivors[0]!.first, last: survivors.at(-1)!.last } : null;
}

/** @param lexer - Installed Univer lexer. @param edit - Source formula and its structural change.
 * @returns Formula text with only the affected references replaced. */
export function rewriteUniverAxisReferences(lexer: LexerTreeBuilder, { formula, ownerName, editedName, splice }: WorkbookAxisFormulaEdit): string {
  return mapUniverReferences(lexer, formula, reference => rewriteReference(reference, ownerName, editedName, splice.axis,
    span => remapSplicedReference(span, splice)));
}

/** @param lexer - Installed Univer lexer. @param edit - Formula and shifted cell lanes.
 * @returns Formula with affected rectangular references relocated. */
export function rewriteUniverCellShiftReferences(lexer: LexerTreeBuilder, { shift, formula, ownerName, editedName }: WorkbookCellShiftFormulaEdit): string {
  const splice = workbookCellShiftSplice(shift);
  return mapUniverReferences(lexer, formula, reference => rewriteReference(reference, ownerName, editedName, splice.axis,
    span => remapSplicedReference(span, splice), shift));
}

/** @param lexer - Installed Univer lexer. @param edit - Formula and whole-axis relocation.
 * @returns Formula preserving qualifiers and absolute markers while applying the cut semantics. */
export function rewriteUniverAxisMoveReferences(lexer: LexerTreeBuilder, { move, formula, ownerName, editedName }: WorkbookAxisMoveFormulaEdit): string {
  return mapUniverReferences(lexer, formula, reference => rewriteReference(reference, ownerName, editedName, move.axis,
    span => mapWorkbookMovedReferenceSpan(span, move)));
}
