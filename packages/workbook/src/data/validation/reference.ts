import { isWorkbookDefinedName } from "../../formula/names/model";
import { splitWorkbookQualifiedReference } from "../../formula/names/target";
import { rebaseWorkbookFormula } from "../../formula/predicate";
import { formatWorkbookSpillReferences } from "../../formula/spill-reference";
import { WorkbookError } from "../../model/error";
import { formatWorkbookColumn, formatWorkbookRange, parseWorkbookRange, workbookRangeSize } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import type { WorkbookValidationReference, WorkbookValidationSource } from "./types";

const absoluteRange = /^\$[A-Z]{1,3}\$[1-9]\d{0,6}(?::\$[A-Z]{1,3}\$[1-9]\d{0,6})?$/iu;
type RangeSource = Extract<WorkbookValidationReference, { kind: "range" }>;

/** Maximum number of cells read for one dropdown list. */
export const workbookValidationSourceLimit = 10_000;

/** @param range - List source rectangle. @returns A bounded single row or column. */
export function validateWorkbookValidationSourceRange(range: WorkbookRange): WorkbookRange {
  if (range.startRow !== range.endRow && range.startColumn !== range.endColumn) {
    throw new WorkbookError("invalid-input", "The dropdown source must be one row or one column.");
  }
  if (workbookRangeSize(range) > workbookValidationSourceLimit) {
    throw new WorkbookError("resource-limit", "A dropdown list can read up to " + workbookValidationSourceLimit + " source cells.");
  }
  return range;
}

/** @param source - Range at the current rule or cell's origin. @param owner - Worksheet owning the rule.
 * @returns The enclosed rectangle, including references whose mixed endpoints trade order. */
export function workbookValidationReferenceRange(source: RangeSource, owner: string): WorkbookRange {
  const sheetId = source.sheetId ?? owner;
  const colon = source.a1.indexOf(":");
  if (!source.relative || colon === -1) return parseWorkbookRange(sheetId, source.a1);
  const first = parseWorkbookRange(sheetId, source.a1.slice(0, colon));
  const last = parseWorkbookRange(sheetId, source.a1.slice(colon + 1));
  return { sheetId, startRow: Math.min(first.startRow, last.startRow), endRow: Math.max(first.endRow, last.endRow),
    startColumn: Math.min(first.startColumn, last.startColumn), endColumn: Math.max(first.endColumn, last.endColumn) };
}

/** @param source - Authored or imported list range. @param owner - Worksheet owning the rule.
 * @returns Immutable canonical coordinates with relative markers preserved. */
export function copyWorkbookValidationRangeSource(source: RangeSource, owner: string): RangeSource {
  const { a1, sheetId, relative, spill } = source;
  if (typeof a1 !== "string" || sheetId !== undefined && (typeof sheetId !== "string" || !sheetId.trim())
    || relative !== undefined && relative !== true || spill !== undefined && spill !== true) {
    throw new WorkbookError("invalid-input", "Choose an A1 range in a workbook worksheet.");
  }
  const followsCell = relative === true && !absoluteRange.test(a1);
  const range = workbookValidationReferenceRange(source, owner);
  if (!followsCell) validateWorkbookValidationSourceRange(range);
  if (spill && (workbookRangeSize(range) !== 1 || followsCell && a1.includes(":"))) {
    throw new WorkbookError("invalid-input", "A dynamic dropdown source requires one anchor cell.");
  }
  return Object.freeze({ kind: "range", a1: followsCell ? a1.toUpperCase() : formatWorkbookRange(range),
    ...(followsCell && { relative: true }), ...(sheetId && { sheetId }), ...(spill && { spill }) });
}

/** @param source - List range relative to its original destination. @param rows - Target row offset.
 * @param columns - Target column offset. @returns Reference at the new destination, with fixed axes retained. */
export function rebaseWorkbookValidationRangeSource(source: RangeSource, rows: number, columns: number): WorkbookValidationSource {
  if (!source.relative || !rows && !columns) return source;
  const a1 = rebaseWorkbookFormula("=" + source.a1, rows, columns).slice(1);
  if (a1.includes("#REF!")) return { kind: "broken" };
  return a1 === source.a1 ? source : { ...source, a1 };
}

/** @param original - Original A1 endpoint. @param row - Mapped row. @param column - Mapped column.
 * @returns Endpoint with the original absolute-coordinate markers. */
function formatEndpoint(original: string, row: number, column: number): string {
  const [, fixedColumn, fixedRow] = /^(\$?)[A-Z]{1,3}(\$?)[1-9]\d{0,6}$/iu.exec(original)!;
  return fixedColumn + formatWorkbookColumn(column) + fixedRow + (row + 1);
}

/** @param source - Authored list range at the relevant origin. @param owner - Worksheet owning the rule.
 * @param map - Structural transformation of physical coordinates. @returns Shifted range with the same reference semantics. */
export function mapWorkbookValidationRangeSource(source: RangeSource, owner: string,
  map: (range: WorkbookRange) => WorkbookRange | null): WorkbookValidationSource {
  const before = workbookValidationReferenceRange(source, owner);
  const moved = map(before);
  if (!moved) return { kind: "broken" };
  if (moved === before) return source;
  const projected = moved.sheetId === before.sheetId ? source : { ...source, sheetId: moved.sheetId };
  if (!source.relative) {
    const a1 = formatWorkbookRange(moved);
    return a1 === source.a1 ? projected : { ...projected, a1 };
  }
  const [first, last] = source.a1.split(":") as [string, string?];
  const anchor = parseWorkbookRange(before.sheetId, first);
  // A mixed reference can reverse endpoint order after rebasing. Each marker stays with its original endpoint.
  const rowsReversed = anchor.startRow > before.startRow, columnsReversed = anchor.startColumn > before.startColumn;
  const start = formatEndpoint(first, rowsReversed ? moved.endRow : moved.startRow, columnsReversed ? moved.endColumn : moved.startColumn);
  const a1 = last ? start + ":" + formatEndpoint(last, rowsReversed ? moved.startRow : moved.endRow,
    columnsReversed ? moved.startColumn : moved.endColumn) : start;
  return a1 === source.a1 ? projected : { ...projected, a1 };
}

/** @param text - A1 range, single spill anchor, or named reference with an optional sheet prefix.
 * @param owner - Worksheet of the rule. @param directory - Identities of its workbook's sheets.
 * @param preserveRelative - Interpret bare components as relative to the rule, using native formula notation.
 * @returns A portable reference using worksheet identities. */
export function parseWorkbookValidationReference(text: string, owner: string, directory: readonly WorkbookWorksheetIdentity[],
  preserveRelative = false): WorkbookValidationReference {
  const input = formatWorkbookSpillReferences(text.trim().replace(/^=/u, "").trim(), "postfix").formula;
  const qualified = splitWorkbookQualifiedReference(input);
  const name = qualified?.sheet.toUpperCase();
  const sheetId = qualified && directory.find(sheet => sheet.name.toUpperCase() === name)?.id;
  if (qualified && !sheetId) throw new WorkbookError("unknown-sheet", "请选择此工作簿内的来源工作表。");
  const reference = qualified?.reference ?? input;
  if (isWorkbookDefinedName(reference)) return { kind: "name", name: reference, ...(sheetId && { scopeSheetId: sheetId }) };
  const spill = reference.endsWith("#");
  const address = spill ? reference.slice(0, -1) : reference;
  return copyWorkbookValidationRangeSource({ kind: "range", a1: address,
    ...(preserveRelative && { relative: true }), ...(sheetId && { sheetId }), ...(spill && { spill: true }) }, owner);
}

/** @param source - Portable workbook reference. @param sheetName - Current name of an explicit scope.
 * @param absolute - Include native absolute-coordinate markers for fixed sources. @returns Source text for a field or file formula. */
export function formatWorkbookValidationReference(source: WorkbookValidationReference, sheetName: (id: string) => string,
  absolute = false): string {
  const sheetId = source.kind === "name" ? source.scopeSheetId : source.sheetId;
  const name = sheetId && sheetName(sheetId);
  const prefix = !name ? "" : /^[\p{L}\p{M}\p{N}_.]+$/u.test(name) ? name + "!" : "'" + name.replaceAll("'", "''") + "'!";
  if (source.kind === "name") return prefix + source.name;
  const address = absolute && !source.relative ? source.a1.replace(/([A-Z]+)(\d+)/gu, "$$$1$$$2") : source.a1;
  return prefix + address + (source.spill ? "#" : "");
}
