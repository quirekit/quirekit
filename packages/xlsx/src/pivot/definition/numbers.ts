import type { WorkbookPivotNumberGroup } from "@quirekit/workbook";
import type { XlsxPivotCache } from "../types";

/** @param input - Shared cache fields. @param axes - Role of each field in this definition.
 * @param members - Native item ordinals by field. @returns Numeric groups active on the row or column axis. */
export function readXlsxPivotNumberGroups(input: XlsxPivotCache, axes: ReadonlyMap<number, string>,
  members: readonly (readonly number[])[]): readonly WorkbookPivotNumberGroup[] {
  const groups: WorkbookPivotNumberGroup[] = [];
  for (const level of input.numberFields.values()) {
    const { field, start, end, interval, autoStart, autoEnd, integer, items } = level;
    const axis = axes.get(field);
    if (axis === "axisPage") throw new Error("数值分组用作报表筛选时无法映射为普通筛选。");
    if (axis !== "axisRow" && axis !== "axisCol") continue;
    const order = members[field]!;
    groups.push({ field, interval, ...(autoStart ? {} : { start }), ...(autoEnd ? {} : { end }),
      labels: { start, end, integer, items, ...(order.some((value, index) => index > 0 && value < order[index - 1]!) && { order }) } });
  }
  return groups;
}
