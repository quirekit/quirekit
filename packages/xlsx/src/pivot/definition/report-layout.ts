import type { Element } from "@xmldom/xmldom";
import type { WorkbookPivotReportLayout } from "@quirekit/workbook";
import { child, readIndex } from "../../opc/xml";
import { pivotMembers } from "../xml";
import { readXlsxPivotFieldRepeat, readXlsxPivotFlag, readXlsxPivotRepeatDefault } from "./extension";

/** @param root - Native report definition. @param rowFields - Indices of the native row axis.
 * @param columnFields - Indices of the native column axis.
 * @returns A uniform row form and label policy, or legacy tabular behavior. */
export function readXlsxPivotReportLayout(root: Element, rowFields: readonly number[], columnFields: readonly number[]): WorkbookPivotReportLayout | undefined {
  const compact = readXlsxPivotFlag(root, "compact") ?? true;
  const outline = readXlsxPivotFlag(root, "outline") ?? false;
  const indent = readIndex(root, "indent");
  if ((readXlsxPivotFlag(root, "compactData") ?? compact) !== compact
    || (readXlsxPivotFlag(root, "outlineData") ?? outline) !== outline
    || compact && root.hasAttribute("indent") && indent !== 0 && indent !== 1) {
    throw new Error("数据透视表使用了未支持的混合布局或缩进。");
  }
  const form = compact ? "compact" : outline ? "outline" : "tabular";
  const fields = pivotMembers(child(root, "pivotFields"), "pivotField");
  const repeatDefault = readXlsxPivotRepeatDefault(root);
  const repeat = fields.map(readXlsxPivotFieldRepeat);
  const axes = [...rowFields, ...columnFields];
  const labelPolicies = new Set(axes.map(index => repeat[index] ?? repeatDefault ?? false));
  if (labelPolicies.size > 1) throw new Error("数据透视表含逐字段的混合标签显示设置。");
  for (const index of rowFields) {
    const field = fields[index];
    if (!field) throw new Error("数据透视表的行字段超出了定义范围。");
    const fieldCompact = readXlsxPivotFlag(field, "compact") ?? compact;
    const fieldOutline = readXlsxPivotFlag(field, "outline") ?? outline;
    if (fieldCompact !== compact || !compact && fieldOutline !== outline) {
      throw new Error("数据透视表含不同显示形式的行字段。");
    }
  }
  // Older QuireKit exports without a report extension used repeated tabular labels.
  if (form === "tabular" && !child(root, "extLst") && repeatDefault === undefined
    && axes.every(index => repeat[index] === undefined)) return;
  return { form, repeatLabels: labelPolicies.has(true) || !axes.length && repeatDefault === true };
}
