import type { Element } from "@xmldom/xmldom";
import { indexWorkbookFormulaSpills, parseWorkbookRange, workbookRangeSize, workbookSpillOffset,
  workbookTransactionCellLimit, type WorkbookAddress, type WorkbookCachedFormulaResult, type WorkbookFormulaSpill } from "@quirekit/workbook";
import { child, children, readIndex, spreadNs } from "../../opc/xml";

/** @param data - Native sheetData. @param sheetId - Stable worksheet ID. @param indexes - Recognized dynamic metadata indexes.
 * @param restrictions - Preserved source diagnostics. @returns Array ownership and a collector for the child caches. */
export function readXlsxWorksheetSpills(data: Element, sheetId: string, indexes: ReadonlySet<number>, restrictions: Set<string>) {
  const entries: WorkbookFormulaSpill[] = [];
  const mutable = new Map<WorkbookFormulaSpill, WorkbookCachedFormulaResult[]>();
  const occupied: WorkbookAddress[] = [];
  let count = 0;
  try {
    // Find sources first because covered values can appear before their source in the native row stream.
    for (const row of children(data, "row")) for (const cell of children(row, "c")) {
      const formula = child(cell, "f");
      if (!formula && !cell.hasAttribute("cm") && !cell.hasAttribute("vm")) continue;
      const reference = cell.getAttribute("r");
      if (!reference && !cell.hasAttribute("cm")) continue;
      const position = parseWorkbookRange(sheetId, reference ?? "");
      if (workbookRangeSize(position) !== 1) throw new Error("数组源单元格地址无效。");
      const address = { sheetId, row: position.startRow, column: position.startColumn };
      occupied.push(address);
      if (!indexes.has(readIndex(cell, "cm") ?? 0)) continue;
      if (formula?.namespaceURI !== spreadNs || formula.getAttribute("t") !== "array" || !formula.textContent || cell.hasAttribute("vm")) {
        throw new Error("数组元数据缺少有效源公式。");
      }
      const range = parseWorkbookRange(sheetId, formula.getAttribute("ref") ?? "");
      if (range.startRow !== address.row || range.startColumn !== address.column) throw new Error("数组公式不在源区域左上角。");
      const size = workbookRangeSize(range);
      count += size;
      if (count > workbookTransactionCellLimit) throw new Error("动态数组缓存超过当前容量。");
      const values: WorkbookCachedFormulaResult[] = Array.from({ length: size - 1 }, () => ({ status: "unavailable" }));
      const entry = { range, values };
      entries.push(entry);
      mutable.set(entry, values);
    }
    const arrays = indexWorkbookFormulaSpills(entries);
    for (const address of occupied) {
      const spill = arrays.at(address);
      if (spill && workbookSpillOffset(spill, address) > 0) throw new Error("数组范围包含其他公式或元数据。");
    }
    return {
      at: arrays.at,
      /** @param spill - Owning source and outputs. @param offset - Positive row-major offset. @param result - Native child cache. */
      record(spill: WorkbookFormulaSpill, offset: number, result: WorkbookCachedFormulaResult): void {
        mutable.get(spill)![offset - 1] = result;
      }
    };
  } catch {
    restrictions.add("暂未支持的动态数组范围或缓存");
    return undefined;
  }
}
