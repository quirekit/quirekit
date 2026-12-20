import { readXlsxDateSerial } from "../../value/date";
import { decodeXlsxText } from "../../worksheet/text";
import type { createBlocks } from "./blocks";

/** @param blocks - Local compact value store. @param calendar - Workbook date system.
 * @param shared - Maps a source string index to the current sheet. @returns Scalar decoder sharing the worksheet's string table. */
export function values(blocks: ReturnType<typeof createBlocks>, calendar: "1900" | "1904",
  shared: (index: number) => number) {
  return {
    /** @param row - Original row. @param column - Original column. @param style - Sheet-local number format.
     * @param type - SpreadsheetML type. @param formula - This position has a native expression.
     * @param raw - Stored result, distinct from a missing cache. */
    cell(row: number, column: number, style: number, type: string, formula: boolean, raw: string | undefined) {
      if (raw === undefined || (!type || type === "n") && !raw.trim()) {
        if (formula) blocks.append(row, column, style, 4, 0);
        return;
      }
      if (type === "s") {
        if (!/^\d+$/u.test(raw)) throw new Error("XLSX 的共享字符串索引无效。");
        blocks.append(row, column, style, 1, shared(Number(raw)));
      } else if (type === "str" || type === "inlineStr") {
        blocks.append(row, column, style, 1, blocks.store(type === "str" ? decodeXlsxText(raw) : raw));
      } else if (type === "e") {
        blocks.append(row, column, style, 3, blocks.store(raw));
      } else if (type === "b" && /^(?:0|1|false|true)$/u.test(raw)) {
        blocks.append(row, column, style, 2, Number(raw === "1" || raw === "true"));
      } else if (type === "d") {
        const serial = readXlsxDateSerial(raw, calendar);
        if (serial === undefined) throw new Error("XLSX 日期无效。");
        blocks.append(row, column, style, 0, serial);
      } else if ((!type || type === "n") && /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/u.test(raw.trim()) && Number.isFinite(Number(raw))) {
        blocks.append(row, column, style, 0, Number(raw));
      } else throw new Error("XLSX 包含无法识别的单元格类型或结果。");
    }
  };
}
