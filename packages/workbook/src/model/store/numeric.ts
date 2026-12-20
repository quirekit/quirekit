import { copyWorkbookCell } from "../cell";
import { WorkbookError } from "../error";
import { validateWorkbookAddress, workbookColumns } from "../range";
import type { WorkbookCell, WorkbookSheet } from "../types";
import type { StoredSheet } from "./types";

// Only these immutable scalar flyweights are shared. Never retain arbitrary workbook values globally.
const integers: WorkbookCell[] = [];

/** @param value - Validated scalar. @returns An immutable value for a reader or history record. */
export function numberCell(value: number): WorkbookCell {
  if (value >= 0 && value < 4096 && Number.isInteger(value)) {
    return integers[value] ??= Object.freeze({ kind: "value", value });
  }
  return Object.freeze({ kind: "value", value });
}

/** A contiguous run of authored numbers. No sparse entries are allocated until the first edit. */
export class NumericRow {
  /** @param first - First occupied column. @param numbers - Private normalized inputs. */
  constructor(private readonly first: number, private readonly numbers: Float64Array) {}

  /** @returns Number of occupied columns. */
  get size(): number { return this.numbers.length; }

  /** @param column - Zero-based source column. @returns Whether it lies in this contiguous run. */
  has(column: number): boolean {
    return Number.isInteger(column) && column >= this.first && column < this.first + this.size;
  }

  /** @param column - Zero-based source column. @returns Immutable value or blank. */
  get(column: number): WorkbookCell | undefined {
    return this.has(column) ? numberCell(this.numbers[column - this.first]!) : undefined;
  }

  /** @param column - First covered index, validated against the current row before publication.
   * @param values - Packed replacement values. @param offset - Row start in the buffer. @param width - Covered positions. */
  install(column: number, values: Float64Array, offset: number, width: number): void {
    this.numbers.set(values.subarray(offset, offset + width), column - this.first);
  }

  /** @returns Occupied columns in native order. */
  *keys(): IterableIterator<number> {
    for (let i = 0; i < this.size; i++) yield this.first + i;
  }

  /** @returns The same entries as the sparse store exposes to range readers. */
  *[Symbol.iterator](): IterableIterator<[number, WorkbookCell]> {
    for (let i = 0; i < this.size; i++) yield [this.first + i, numberCell(this.numbers[i]!)];
  }
}

/** @param rows - Live sheet storage. @param index - Row about to be changed.
 * @returns A writable detached map for the touched row, or nothing for a missing row. */
export function writableRow(rows: StoredSheet["rows"], index: number) {
  const prior = rows.get(index);
  if (!prior || prior instanceof Map) return prior;
  const sparse = new Map(prior);
  rows.set(index, sparse);
  return sparse;
}

/** @param sheet - Caller-owned inputs in any storage order.
 * @returns Validated row storage. Noncontiguous and mixed rows keep the regular sparse representation. */
export function hydrateRows({ cells, name }: WorkbookSheet): StoredSheet["rows"] {
  const rows: StoredSheet["rows"] = new Map();
  for (let start = 0; start < cells.length;) {
    const first = cells[start]!, index = first.row;
    let end = start + 1;
    while (end < cells.length && cells[end]!.row === index) end++;
    // Do not assume that an imported row is sorted, unique or represented by a single run.
    const numbers = end - start >= 8 && end - start <= workbookColumns && !rows.has(index) ? new Float64Array(end - start) : undefined;
    let packed = !!numbers;
    if (numbers) for (let i = start; i < end; i++) {
      const cell = cells[i]!, input = cell.input;
      if (cell.column !== first.column + i - start || input.kind !== "value" || input.textRuns !== undefined
        || typeof input.value !== "number" || !Number.isFinite(input.value)) { packed = false; break; }
      validateWorkbookAddress(cell);
      numbers[i - start] = input.value || 0;
    }
    if (numbers && packed) rows.set(index, new NumericRow(first.column, numbers));
    else {
      const row = writableRow(rows, index) ?? new Map<number, WorkbookCell>();
      for (let i = start; i < end; i++) {
        const cell = cells[i]!;
        validateWorkbookAddress(cell);
        if (row.has(cell.column)) throw new WorkbookError("invalid-input", `Duplicate cell in ${name}.`);
        row.set(cell.column, copyWorkbookCell(cell.input));
      }
      rows.set(index, row);
    }
    start = end;
  }
  return rows;
}
