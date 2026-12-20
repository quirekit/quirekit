import { hasWorkbookExternalReference, usesWorkbookExternalAiFunction } from "@quirekit/workbook";
import type { Element } from "@xmldom/xmldom";
import {
  formatWorkbookSpillReferences,
  isWorkbookSpreadsheetErrorCode,
  type WorkbookAddress,
  type WorkbookCell,
  type WorkbookSession,
  type WorkbookTextCell
} from "@quirekit/workbook";
import { child } from "../../opc/xml";
import type { styleColorReader } from "../../styles/color";
import { readXlsxDateSerial } from "../../value/date";
import { decodeXlsxText } from "../text";
import { readXlsxFormulaCache } from "../formula/cache";
import { createXlsxSharedFormulaReader } from "../formula/shared/read";
import { readXlsxTextCell } from "../rich-text";

/**
 * @param cell - Authored XLSX cell.
 * @param strings - Loaded shared strings.
 * @param color - Theme and palette resolver for inline run colors.
 * @param dateSystem - Serial date system declared by the workbook.
 * @param restrictions - Workbook features which require the original to stay read-only.
 * @param dynamic - Whether the formula is a recognized dynamic source.
 * @param shared - Resolves member expressions against the worksheet's native masters.
 * @param address - Validated zero-based cell address.
 * @param external - Checks known external workbook slots against their cache directory.
 * @returns Authored input for this position, if present.
 */
export function readInput(cell: Element, strings: readonly WorkbookTextCell[], color: ReturnType<typeof styleColorReader>,
  dateSystem: WorkbookSession["dateSystem"], restrictions: Set<string>, dynamic: boolean,
  shared: ReturnType<typeof createXlsxSharedFormulaReader>, address: WorkbookAddress,
  external?: ((formula: string) => boolean) | undefined): WorkbookCell | null {
  const formula = child(cell, "f");
  if (formula) {
    const type = formula.getAttribute("t") || "normal";
    const authored = type === "shared" ? shared(formula, address.row, address.column)
      : dynamic || type === "normal" ? formula.textContent : undefined;
    if (authored) {
      if (hasWorkbookExternalReference(authored) && !external?.(authored)) restrictions.add("外部工作簿引用");
      const source = formatWorkbookSpillReferences(authored, "postfix");
      if (!source.complete) restrictions.add("工作簿含暂未支持的溢出范围引用");
      const expression = "=" + source.formula;
      const externalResult = !dynamic && usesWorkbookExternalAiFunction(expression) ? readXlsxFormulaCache(cell, strings, dateSystem) : undefined;
      return { kind: "formula", formula: expression,
        ...(externalResult && externalResult.status !== "unavailable" && { externalResult }) };
    }
    restrictions.add(type === "shared" ? "共享公式分组或引用无法展开" : "数组公式或模拟运算表");
  }
  const type = cell.getAttribute("t") ?? "";
  if (type === "inlineStr") {
    const inline = child(cell, "is");
    return inline ? readXlsxTextCell(inline, color) : { kind: "value", value: "" };
  }
  const cached = child(cell, "v")?.textContent;
  if (cached == null) return null;
  if (formula && !cached.trim() && (type === "" || type === "n")) return null;
  if (type === "s") {
    const shared = /^\d+$/u.test(cached) ? strings[Number(cached)] : undefined;
    if (shared === undefined) throw new Error("XLSX 的共享字符串索引无效。");
    return shared;
  }
  if (type === "str") return { kind: "value", value: decodeXlsxText(cached) };
  if (type === "b") return { kind: "value", value: cached === "1" || cached === "true" };
  if (type === "e" && isWorkbookSpreadsheetErrorCode(cached)) return { kind: "error", code: cached };
  if (type === "d" || type === "e") {
    const serial = type === "d" ? readXlsxDateSerial(cached, dateSystem) : undefined;
    if (serial === undefined) restrictions.add("原生日期或错误常量");
    return { kind: "value", value: serial ?? cached };
  }
  const value = Number(cached);
  if (cached.trim() !== "" && Number.isFinite(value) && (type === "" || type === "n")) return { kind: "value", value };
  throw new Error(`不支持的 XLSX 单元格值类型 ${type || "数值"}。`);
}
