import { workbookColumns } from "@quirekit/workbook";
import type { XlsxColumnGroup, XlsxGroupQuery, XlsxGroupSummary } from "../types";
import { accumulate, aggregate, finish } from "./aggregate";
import { scalarAt } from "./payload";
import { blockSize, position } from "./positions";
import type { PackedBlock, SparseBlock } from "./types";

const groupLimit = 256;
// Include room for the key, accumulator, map entry and the resulting message while both are live.
const groupBytes = 2048;

/** @param kind - Stored scalar kind. @param value - Numeric value or text offset.
 * @param strings - Verified local strings. @returns Typed key without coercing identifiers into numbers. */
function groupKey(kind: number, value: number, strings: readonly (string | undefined)[]): XlsxColumnGroup["key"] {
  if (kind === 0) return value;
  if (kind === 2) return Boolean(value);
  if (kind === 3) throw new Error("分组列含错误值，请修正后重试。");
  if (kind === 4) throw new Error("分组列有公式没有保存结果，请重算后保存。");
  const text = strings[value];
  if (text === undefined) throw new Error("XLSX 的共享字符串索引无效。");
  if (text.length > 256) throw new Error("分组列的文本过长，请选择较短的分组列。");
  return text;
}

/** @param blocks - Verified row-major worksheet blocks. @param strings - Resolved local text slots.
 * @param cells - Occupied cell count, including the final partial block.
 * @param available - Space left after the verified sheet index. @param query - Validated worksheet columns.
 * @returns The whole projection or an error without publishing incomplete groups. */
export function summarizeGroups(blocks: readonly (SparseBlock | PackedBlock)[], strings: readonly (string | undefined)[],
  cells: number, available: number, query: XlsxGroupQuery): XlsxGroupSummary {
  const groups = new Map<XlsxColumnGroup["key"], { firstRow: number; rows: number; stats: ReturnType<typeof aggregate> }>();
  const total = aggregate();
  let rows = 0, row = -1, key: XlsxColumnGroup["key"] = null, kind = -1, value = 0;
  let skip = false;

  /** Commit a row only after both its key and amount are known, even when they straddle a block. */
  function commitRow(): void {
    if (row < 0 || skip) return;
    let group = groups.get(key);
    if (!group) {
      if (groups.size >= groupLimit) throw new Error("超过 256 组，请选择类别较少的分组列。");
      if ((groups.size + 1) * groupBytes > available) throw new Error("剩余内存不足以分组，仍可查看整列合计。");
      groups.set(key, group = { firstRow: row, rows: 0, stats: aggregate() });
    }
    group.rows++;
    rows++;
    if (kind < 0) return;
    accumulate(group.stats, kind, value);
    accumulate(total, kind, value);
  }

  // An occupied row may have neither projected cell. Implicit gaps have no stored data and do not count.
  for (let n = 0; n < blocks.length; n++) {
    const block = blocks[n]!;
    const length = Math.min(blockSize, cells - n * blockSize);
    for (let i = 0; i < length; i++) {
      const address = position(block, i);
      const next = Math.floor(address / workbookColumns);
      if (row !== next) {
        commitRow();
        skip = row < 0 && query.skipFirstRow === true;
        row = next;
        key = null;
        kind = -1;
      }
      const column = address - row * workbookColumns;
      if (skip || column !== query.column && column !== query.by) continue;
      const [type, payload] = scalarAt(block, i);
      if (column === query.by) key = groupKey(type, payload, strings);
      if (column === query.column) { kind = type; value = payload; }
    }
  }
  commitRow();
  return { rows, ...finish(total), groups: Array.from(groups, ([key, group]) =>
    ({ key, firstRow: group.firstRow, rows: group.rows, ...finish(group.stats) })) };
}
