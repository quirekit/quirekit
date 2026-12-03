import { WorkbookError } from "../../../model/error";
import type { WorkbookPivotDisplay, WorkbookPivotDisplayMode } from "./types";

/** Order and display labels for the worksheet PivotTable value menu. */
export const workbookPivotDisplayLabels = Object.freeze({
  percentOfCol: "列汇总的百分比", percentOfRow: "行汇总的百分比", percentOfTotal: "总计的百分比",
  percentOfParentRow: "父行汇总的百分比", percentOfParentCol: "父列汇总的百分比",
  percentOfParent: "父级汇总的百分比", index: "指数"
} satisfies Record<WorkbookPivotDisplayMode, string>);

/** @param display - Candidate calculation. @param grouping - Current grouping fields.
 * @returns An immutable configuration shared by the workbook and its native export. */
export function copyWorkbookPivotDisplay(display: WorkbookPivotDisplay, grouping: readonly number[]): WorkbookPivotDisplay {
  if (!display || !Object.hasOwn(workbookPivotDisplayLabels, display.mode)) {
    throw new WorkbookError("invalid-input", "请选择有效的透视值显示方式。");
  }
  if (display.mode === "percentOfParent") {
    if (!grouping.includes(display.baseField)) {
      throw new WorkbookError("invalid-input", "请选择行或列中的字段作为透视值的基准字段。");
    }
    return Object.freeze({ mode: display.mode, baseField: display.baseField });
  }
  return Object.freeze({ mode: display.mode });
}

/** @param display - Value calculation for the current measure. @returns Default format of a ratio, if applicable. */
export function workbookPivotDisplayNumberFormat(display: WorkbookPivotDisplay | undefined): "0.00%" | undefined {
  return display && display.mode !== "index" ? "0.00%" : undefined;
}
