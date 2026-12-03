import type { Element } from "@xmldom/xmldom";
import type { WorkbookPivotLayout } from "@quirekit/workbook";
import { hasKnownAttributes, hasKnownChildren } from "../../opc/shape";
import { child, isTrue, readIndex } from "../../opc/xml";
import { pivotMembers } from "../xml";

/** @param root - Native definition. @param name - Axis field container. @returns Field offsets including the values marker. */
function readFields(root: Element, name: string): number[] {
  return pivotMembers(child(root, name), "field").map(field => {
    const index = field.getAttribute("x") === "-2" ? -2 : readIndex(field, "x");
    if (index === undefined || !hasKnownAttributes(field, ["x"]) || !hasKnownChildren(field, [])) {
      throw new Error("数据透视表有无法解析的轴字段。");
    }
    return index;
  });
}

/** @param root - Native definition. @param measures - Number of value fields.
 * @returns Ordinary fields and the validated placement of the synthetic field. */
export function readXlsxPivotAxes(root: Element, measures: number): Pick<WorkbookPivotLayout, "rowFields" | "columnFields" | "valuesAxis"> {
  const rows = readFields(root, "rowFields"), columns = readFields(root, "colFields");
  const onRows = root.getAttribute("dataOnRows") ?? "";
  const axis = isTrue(onRows) ? "row" : "column";
  const slots = axis === "row" ? rows : columns;
  const markers = [...rows, ...columns].filter(field => field === -2).length;
  const declared = readIndex(root, "dataPosition");
  const position = measures > 1 ? slots.indexOf(-2) : declared ?? 0;
  if (!["", "0", "1", "false", "true"].includes(onRows) || markers !== Number(measures > 1) || position < 0
    || measures === 1 && position > slots.length
    || root.hasAttribute("dataPosition") && declared !== position) {
    throw new Error("数据透视表值字段使用了未支持的排列方式。");
  }
  return { rowFields: rows.filter(field => field !== -2), columnFields: columns.filter(field => field !== -2),
    ...(markers || axis === "row" || declared !== undefined ? { valuesAxis: { axis, position } } : {}) };
}
