import type { Element } from "@xmldom/xmldom";
import { maximumWorkbookPivotCalculatedFields, type WorkbookPivotCalculatedField } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child } from "../../opc/xml";
import { decodeXlsxText, encodeXlsxText } from "../../worksheet/text";
import { pivotChild } from "../xml";

/** @param fields - Cache fields in native order. @param names - Decoded field captions.
 * @param width - Source table width. @returns Calculated definitions indexed by the native field. */
export function readXlsxPivotCalculatedFields(fields: readonly Element[], names: readonly string[],
  width: number): ReadonlyMap<number, WorkbookPivotCalculatedField> {
  const calculated = new Map<number, WorkbookPivotCalculatedField>();
  fields.forEach((field, index) => {
    if (!field.hasAttribute("formula")) return;
    const formula = decodeXlsxText(field.getAttribute("formula") ?? "").trim();
    const shared = child(field, "sharedItems");
    if (index < width || !formula || !["0", "false"].includes(field.getAttribute("databaseField") ?? "")
      || !["0", ""].includes(field.getAttribute("numFmtId") ?? "")
      || !hasKnownAttributes(field, ["name", "numFmtId", "formula", "databaseField"])
      || !hasKnownChildren(field, ["sharedItems"]) || shared && (!hasKnownAttributes(shared, ["count"])
        || !["0", ""].includes(shared.getAttribute("count") ?? "") || !hasKnownChildren(shared, []))) {
      throw new Error("数据透视表含未支持的计算字段定义。");
    }
    calculated.set(index, { name: names[index]!, formula: formula.startsWith("=") ? formula : "=" + formula });
  });
  if (calculated.size > maximumWorkbookPivotCalculatedFields) throw new Error("数据透视表的计算字段数量超出上限。");
  return calculated;
}

/** @param parent - Cache field list. @param field - Validated calculated definition. */
export function writeXlsxPivotCalculatedField(parent: Element, { name, formula }: WorkbookPivotCalculatedField): void {
  pivotChild(parent, "cacheField", { name: encodeXlsxText(name), numFmtId: 0,
    formula: encodeXlsxText(formula.slice(1)), databaseField: false });
}
