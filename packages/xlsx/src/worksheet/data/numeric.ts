import { formatWorkbookColumn, type WorkbookCell, type WorkbookStoredCell } from "@quirekit/workbook";
import { plainRowHeader } from "./header";
import { numericStyleBytes } from "./budget";
import type { NativeNumericRow } from "./types";

// Only the strict, fully addressed numeric subset with optional explicit style references may bypass the regular importer.
// The surrounding XML parser establishes the namespace, depth, and both row boundaries.
const cell = /<c r="([A-Z]{1,3})([1-9]\d{0,6})"(?: s="(\d{1,5})")?(?: t="n")?><v>([+-]?(?:\d+\.?\d*|\.\d+)(?:[Ee][+-]?\d+)?)<\/v><\/c>/y;
const columns: string[] = [];

/** @param xml - Validated SpreadsheetML part. @param start - Index of the opening row tag.
 * @param end - First character after the closing tag. @param row - Absolute, zero-based row.
 * @param previous - Earlier numeric row, eligible for sharing the same read-only style references.
 * @returns Numeric payload only when the entire source row can be represented losslessly. */
export function numericRow(xml: string, start: number, end: number, row: number, previous?: NativeNumericRow): NativeNumericRow | undefined {
  const id = String(row + 1);
  if (end - start < 160) return;
  const header = plainRowHeader(xml, start, end, row);
  if (!header) return;
  const values: number[] = [];
  let styles: Record<number, number> | undefined, count = 0;
  let repeat = !!previous?.styles;
  cell.lastIndex = start + header.tag.length;
  while (cell.lastIndex < end - 6) {
    const match = cell.exec(xml), column = values.length;
    if (!match || column >= header.limit || match[2] !== id
      || match[1] !== (columns[column] ??= formatWorkbookColumn(column))) return;
    if (match[3] !== undefined) {
      const style = Number(match[3]);
      if (style > 65535) return;
      (styles ??= {})[column] = style;
      if (previous?.styles?.[column] !== style) repeat = false;
      count++;
    }
    const value = Number(match[4]);
    if (!Number.isFinite(value)) return;
    values.push(value);
  }
  if (cell.lastIndex !== end - 6 || values.length < 8) return;
  const numbers = Float64Array.from(values), styleBytes = numericStyleBytes(count);
  if (!styles) return { row, numbers, styleBytes };
  // An identical reference at every styled column plus the same count proves equality of the sparse maps.
  const shared = repeat && styleBytes === previous?.styleBytes ? previous.styles! : Object.freeze(styles);
  return { row, numbers, styles: shared, styleBytes };
}

/** @param source - Verified numbers, independent from all host input objects.
 * @param target - Source-owned native checkpoint. @param pool - Bounded reuse of immutable inputs within one shared worksheet. */
export function appendNumericRow(source: NativeNumericRow, target: WorkbookStoredCell[], pool: WorkbookCell[]): void {
  const { row, numbers } = source;
  for (let column = 0; column < numbers.length; column++) {
    const value = numbers[column]!;
    const input: WorkbookCell = Number.isInteger(value) && value >= 0 && value < 4096 && !Object.is(value, -0)
      ? pool[value] ??= { kind: "value", value } : { kind: "value", value };
    target.push({ row, column, input });
  }
}
