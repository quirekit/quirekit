import { WorkbookError } from "../../model/error";
import type { WorkbookCell, WorkbookValue } from "../../model/types";
import { workbookFillListSeries } from "./lists";

/** @param values - Numeric samples in coordinate order. @returns Their linear fit indexed from the first sample. */
function numericSeries(values: readonly number[]): (position: number) => WorkbookValue {
  if (values.length === 1) return position => finiteNumber(values[0]! + position);
  // Center the fit on the first value and the midpoint so large serials do not lose their smaller increments.
  const midpoint = (values.length - 1) / 2;
  const first = values[0]!;
  let sum = 0, cross = 0, squares = 0;
  values.forEach((value, index) => {
    const centered = index - midpoint;
    sum += value - first;
    cross += centered * (value - first);
    squares += centered * centered;
  });
  const slope = cross / squares;
  const offset = sum / values.length;
  return position => finiteNumber(first + (offset + slope * (position - midpoint)));
}

/** @param result - Computed numeric value. @returns A finite number rounded to spreadsheet precision. */
function finiteNumber(result: number): number {
  if (!Number.isFinite(result)) throw new WorkbookError("invalid-input", "填充序列超出了可保存的数值范围。");
  return Number(result.toPrecision(15));
}

/** @param values - Literal texts in coordinate order.
 * @returns A generator only for identifiers sharing both affixes and an exact integer step. */
function identifierSeries(values: readonly string[]): ((position: number) => WorkbookValue) | undefined {
  const parts = values.map(numberedIdentifier);
  const seed = parts[0];
  if (!seed || parts.some(match => !match || match.prefix !== seed.prefix || match.suffix !== seed.suffix)) return;
  const numbers = parts.map(match => BigInt(match!.digits));
  const first = numbers[0]!;
  const step = numbers.length > 1 ? numbers[1]! - first : 1n;
  if (numbers.some((value, index) => value !== first + step * BigInt(index))) return;
  const width = parts.reduce((max, match) => match!.digits.startsWith("0") ? Math.max(max, match!.digits.length) : max, 0);
  return position => {
    const number = first + step * BigInt(position);
    const digits = String(number < 0 ? -number : number);
    return seed.prefix + (number < 0 ? "-" : "") + digits.padStart(width, "0") + seed.suffix;
  };
}

/** @param code - UTF-16 code unit. @returns Whether it represents an ASCII decimal digit. */
function decimalDigit(code: number): boolean { return code >= 48 && code <= 57; }

/** @param value - Literal text. @returns The last bounded decimal segment and its unchanged surrounding text. */
function numberedIdentifier(value: string): { prefix: string; digits: string; suffix: string } | undefined {
  let end = value.length;
  while (end > 0 && !decimalDigit(value.charCodeAt(end - 1))) end--;
  let start = end;
  while (start > 0 && decimalDigit(value.charCodeAt(start - 1))) {
    start--;
    if (end - start > 32) return;
  }
  if (start < end) return { prefix: value.slice(0, start), digits: value.slice(start, end), suffix: value.slice(end) };
}

/** @param cells - One row or column of authored inputs in coordinate order.
 * @returns A deterministic value generator for numbers, built-in text lists or numbered identifiers. */
export function workbookFillSeries(cells: readonly (WorkbookCell | null)[]): ((position: number) => WorkbookValue) | undefined {
  if (cells.every(cell => cell?.kind === "value" && typeof cell.value === "number")) {
    return numericSeries(cells.map(cell => (cell as { value: number }).value));
  }
  if (cells.every(cell => cell?.kind === "value" && typeof cell.value === "string" && !cell.textRuns?.length)) {
    const texts = cells.map(cell => (cell as { value: string }).value);
    return workbookFillListSeries(texts) ?? identifierSeries(texts);
  }
}
