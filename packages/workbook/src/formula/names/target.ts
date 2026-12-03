import { WorkbookError } from "../../model/error";
import { formatWorkbookColumn, parseWorkbookColumn, parseWorkbookRange, validateWorkbookRange, workbookColumns, workbookRangeSize, workbookRows } from "../../model/range";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { formatWorkbookSpillReferences } from "../spill-reference";
import type { WorkbookDefinedNameTarget } from "./types";

const qualified = /^(?:'((?:[^']|'')+)'|([^'![\]\s]+))!(.+)$/u;
const absoluteCell = /^\$[A-Z]{1,3}\$[1-9]\d{0,6}(?::\$[A-Z]{1,3}\$[1-9]\d{0,6})?$/iu;

/** @param input - Single reference expression. @returns Decoded sheet qualifier and remaining reference, if qualified. */
export function splitWorkbookQualifiedReference(input: string): { sheet: string; reference: string } | undefined {
  const match = qualified.exec(input);
  if (match) return { sheet: match[1]?.replaceAll("''", "'") ?? match[2]!, reference: match[3]! };
}

/** @param sheetId - Named sheet. @param address - A1 including explicit entire rows or columns.
 * @returns A validated target with its original axis semantics. */
export function parseWorkbookNameRange(sheetId: string, address: string): WorkbookDefinedNameTarget & { kind: "range" } {
  const cols = /^\$?([A-Z]{1,3}):\$?([A-Z]{1,3})$/iu.exec(address);
  const rows = /^\$?([1-9]\d{0,6}):\$?([1-9]\d{0,6})$/u.exec(address);
  if (cols || rows) {
    const base = { sheetId, startRow: 0, endRow: workbookRows - 1, startColumn: 0, endColumn: workbookColumns - 1 };
    const range = cols ? { ...base, startColumn: parseWorkbookColumn(cols[1]!), endColumn: parseWorkbookColumn(cols[2]!) }
      : { ...base, startRow: Number(rows![1]) - 1, endRow: Number(rows![2]) - 1 };
    validateWorkbookRange(range);
    return { kind: "range", range, wholeAxis: cols ? "column" : "row" };
  }
  return { kind: "range", range: parseWorkbookRange(sheetId, address) };
}

/** @param text - Native definition or a user-entered reference. @param sheets - Current sheet identities.
 * @param defaultSheetId - In the authoring UI, unqualified A1 addresses are relative to this sheet.
 * @returns A supported definition. Native reads admit only absolute, explicitly qualified references. */
export function parseWorkbookNameTarget(text: string, sheets: readonly WorkbookWorksheetIdentity[],
  defaultSheetId?: string): WorkbookDefinedNameTarget {
  const input = formatWorkbookSpillReferences(text.trim().replace(/^=/u, "").trim(), "postfix").formula;
  const match = splitWorkbookQualifiedReference(input);
  const name = match?.sheet.toUpperCase();
  const sheetId = match ? sheets.find(sheet => sheet.name.toUpperCase() === name)?.id : defaultSheetId;
  const reference = match?.reference ?? input;
  const spill = reference.endsWith("#");
  const address = spill ? reference.slice(0, -1).trimEnd() : reference;
  if (address.toUpperCase() === "#REF!") return { kind: "error" };
  if (!match && /^"(?:[^"]|"")*"$/u.test(input)) return { kind: "value", value: input.slice(1, -1).replaceAll('""', '"') };
  if (!match && /^(TRUE|FALSE)$/iu.test(input)) return { kind: "value", value: input.toUpperCase() === "TRUE" };
  if (!match && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/iu.test(input) && Number.isFinite(Number(input))) {
    return { kind: "value", value: Number(input) };
  }
  const absoluteAxis = /^\$(?:[A-Z]{1,3}:\$[A-Z]{1,3}|[1-9]\d{0,6}:\$[1-9]\d{0,6})$/iu;
  if (sheetId && (defaultSheetId !== undefined || absoluteCell.test(address) || absoluteAxis.test(address))) {
    const target = parseWorkbookNameRange(sheetId, address);
    if (!spill) return target;
    if (workbookRangeSize(target.range) === 1) return { ...target, spill: true };
  }
  throw new WorkbookError("invalid-input", "Use an absolute worksheet range, a single spill source such as B2#, or a scalar value.");
}

/** @param column - Zero-based column. @param row - Zero-based row. @returns One absolute A1 cell. */
function absolutePoint(column: number, row: number): string { return "$" + formatWorkbookColumn(column) + "$" + String(row + 1); }

/** @param target - Supported definition. @param sheetName - Resolves the range's current worksheet name.
 * @returns A formula bar expression including the leading equals sign. */
export function formatWorkbookNameTarget(target: WorkbookDefinedNameTarget, sheetName: (id: string) => string): string {
  if (target.kind === "error") return "=#REF!";
  if (target.kind === "value") return "=" + (typeof target.value === "string"
    ? '"' + target.value.replaceAll('"', '""') + '"' : String(target.value).toUpperCase());
  const { range, wholeAxis, spill } = target;
  const first = absolutePoint(range.startColumn, range.startRow), last = absolutePoint(range.endColumn, range.endRow);
  return "='" + sheetName(range.sheetId).replaceAll("'", "''") + "'!" + (wholeAxis === "row" ? "$" + (range.startRow + 1) + ":$" + (range.endRow + 1)
    : wholeAxis === "column" ? "$" + formatWorkbookColumn(range.startColumn) + ":$" + formatWorkbookColumn(range.endColumn)
      : first === last ? first + (spill ? "#" : "") : first + ":" + last);
}
