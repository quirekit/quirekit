import { validateWorkbookRange, workbookColumns, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookCellResult, type WorkbookRange } from "@quirekit/workbook";
import { accumulate, aggregate, finish } from "./aggregate";
import { summarizeGroups } from "./groups";
import { scalarAt } from "./payload";
import { allocateBlock, blockSize, packPositions, position, sparseBytes } from "./positions";
import type { XlsxColumnSummary, XlsxGroupQuery, XlsxGroupSummary, XlsxViewCell } from "../types";
import type { PackedBlock, SparseBlock } from "./types";

/** @param sheetId - Native worksheet ID. @param formats - Index to source number format.
 * @param limit - Retained storage budget. @returns A bounded append-only index and range reader. */
export function createBlocks(sheetId: string, formats: readonly (string | undefined)[], limit: number) {
  const blocks: (SparseBlock | PackedBlock)[] = [], columns = new Map<number, ReturnType<typeof aggregate>>();
  let active: SparseBlock | undefined;
  const strings: (string | undefined)[] = [];
  let cells = 0, indexedBytes = 0, startRow = -1, endRow = -1, startColumn = workbookColumns, endColumn = -1;

  /** @param cost - Additional retained bytes. */
  function reserve(cost: number): void {
    if ((indexedBytes += cost) > limit) throw new Error("本地查看所需内存过多，请拆分工作表后重试。");
  }

  /** @param text - Stored text, charged once for each unique shared string or inline value.
   * @returns Local string table offset. */
  function store(text: string): number {
    reserve(64 + 2 * text.length);
    return strings.push(text) - 1;
  }

  /** @returns A slot that cannot be read until its shared string has been decoded. */
  function pending(): number {
    reserve(64);
    return strings.push(undefined) - 1;
  }

  /** @param slot - Pending local string index. @param text - Resolved source text. */
  function resolve(slot: number, text: string): void {
    reserve(2 * text.length);
    strings[slot] = text;
  }

  /** @param row - Source row. @param column - Source column. @param style - Local number format.
   * @param kind - 0 number, 1 text, 2 boolean, 3 error, 4 unresolved formula.
   * @param value - Numeric payload or string index. */
  function append(row: number, column: number, style: number, kind: number, value: number): void {
    const offset = cells % blockSize;
    if (offset === 0) { reserve(sparseBytes); blocks.push(active = allocateBlock()); }
    const part = active!;
    part.keys[offset] = row * workbookColumns + column;
    part.values[offset] = value;
    part.kinds[offset] = kind;
    part.formats[offset] = style;
    cells++;
    if (startRow < 0) startRow = row;
    endRow = row;
    startColumn = Math.min(column, startColumn);
    endColumn = Math.max(column, endColumn);
    let stats = columns.get(column);
    if (!stats) { reserve(192); columns.set(column, stats = aggregate()); }
    accumulate(stats, kind, value);
    // Finalize only a full block. Preview reads must see the same coordinates before and after packing.
    if (offset === blockSize - 1) {
      const packed = packPositions(part, limit - indexedBytes);
      if (packed) {
        blocks[blocks.length - 1] = packed;
        indexedBytes -= sparseBytes - packed.bytes;
      }
      active = undefined;
    }
  }

  /** @param key - First acceptable row-major position. @returns Global lower bound across blocks. */
  function locate(key: number): number {
    let left = 0, right = cells;
    while (left < right) {
      const mid = Math.floor((left + right) / 2);
      if (position(blocks[Math.floor(mid / blockSize)]!, mid % blockSize) < key) left = mid + 1;
      else right = mid;
    }
    return left;
  }

  /** @param range - Actual sheet coordinates. @returns Only the requested scalar projection. */
  function preview(range: WorkbookRange): XlsxViewCell[] | undefined {
    validateWorkbookRange(range);
    if (range.sheetId !== sheetId || workbookRangeSize(range) > workbookTransactionCellLimit) throw new Error("请选择当前工作表内不超过 10 万格的范围。");
    const result: XlsxViewCell[] = [];
    let textBytes = 0;
    for (let row = range.startRow; row <= range.endRow; row++) {
      const base = row * workbookColumns;
      for (let i = locate(base + range.startColumn); i < cells; i++) {
        const part = blocks[Math.floor(i / blockSize)]!, offset = i % blockSize;
        const column = position(part, offset) - base;
        if (column > range.endColumn) break;
        const [kind, value] = scalarAt(part, offset);
        if (kind === 1 && strings[value] === undefined) return undefined;
        const format = formats["kinds" in part ? part.formats[offset]! : part.formats?.[offset] ?? part.format];
        const cell: WorkbookCellResult = kind === 4 ? { status: "unavailable" }
          : kind === 3 ? { status: "error", code: strings[value]! }
          : { status: "value", value: kind === 0 ? value : kind === 1 ? strings[value]! : Boolean(value) };
        textBytes += ((kind === 1 || kind === 3 ? strings[value]!.length : 0) + (format?.length ?? 0)) * 2;
        if (textBytes > 16 * 1024 * 1024) throw new Error("所选范围的文本过多，请缩小范围。");
        result.push({ row, column, result: cell, ...(format && { numberFormat: format }) });
      }
    }
    return result;
  }

  /** @param range - Validated sheet coordinates. @returns Fully resolved source values. */
  function read(range: WorkbookRange): XlsxViewCell[] {
    const result = preview(range);
    if (!result) throw new Error("XLSX 的共享字符串索引无效。");
    return result;
  }

  return { store, append, read, preview, reserve, pending, resolve, get cells() { return cells; }, get indexedBytes() { return indexedBytes; },
    get range() { return cells ? { sheetId, startRow, endRow, startColumn, endColumn } : undefined; },
    /** @param column - Requested column. @returns Complete summary with unavailable totals withheld. */
    summary(column: number): XlsxColumnSummary {
      if (!Number.isInteger(column) || column < 0 || column >= workbookColumns) throw new Error("请输入有效的列。");
      return finish(columns.get(column) ?? aggregate());
    },
    /** @param query - Full column breakdown. @returns All groups using only the spare index budget. */
    groupSummary(query: XlsxGroupQuery): XlsxGroupSummary {
      for (const index of [query.column, query.by]) {
        if (!Number.isInteger(index) || index < startColumn || index > endColumn) throw new Error("请输入数据范围内的列标，例如 B。");
      }
      return summarizeGroups(blocks, strings, cells, limit - indexedBytes, query);
    }
  };
}
