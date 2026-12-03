import { workbookCellTextLimit } from "../../../model/cell";
import { WorkbookError } from "../../../model/error";
import { workbookNumberTextParser } from "../../cleanup/numbers";
import { workbookPivotAxisFieldKey, workbookPivotAxisFields } from "../hierarchy/fields";
import type { WorkbookPivotLayout, WorkbookPivotResultValue } from "../types";
import type { WorkbookPivotReportPresentation, WorkbookPivotResultCaption } from "./types";

/** @param value - A proposed caption. @param enabled - Default switch when the property is omitted.
 * @returns A validated caption when either setting differs from its default. */
function copyCaption(value: WorkbookPivotResultCaption | undefined, enabled: boolean): WorkbookPivotResultCaption | undefined {
  if (value === undefined) return;
  if (!value || typeof value.enabled !== "boolean" || typeof value.text !== "string" || value.text.length > workbookCellTextLimit) {
    throw new WorkbookError("invalid-input", "透视表替换值需要有效的开关和单元格文本。");
  }
  if (value.enabled !== enabled || value.text) return Object.freeze({ enabled: value.enabled, text: value.text });
}

/** @param layout - Ordered row fields after validating grouping choices.
 * @returns Immutable, validated presentation settings when present. */
export function copyWorkbookPivotReportPresentation(layout: WorkbookPivotLayout): WorkbookPivotReportPresentation | undefined {
  const display = layout.reportPresentation;
  if (display === undefined) return;
  if (!display || typeof display !== "object" || Array.isArray(display)) {
    throw new WorkbookError("invalid-input", "请指定有效的透视表显示设置。");
  }
  const { blankRows } = display;
  let rows: WorkbookPivotReportPresentation["blankRows"];
  if (blankRows === true) rows = true;
  else if (blankRows !== undefined && blankRows !== false) {
    const available = new Map(workbookPivotAxisFields(layout, layout.rowFields).map(ref => [workbookPivotAxisFieldKey(ref), ref]));
    if (!Array.isArray(blankRows) || blankRows.length > available.size) {
      throw new WorkbookError("invalid-input", "分隔空行需要对应数据透视表的行字段。");
    }
    const selected = new Set<string>();
    for (const ref of blankRows) {
      const key = ref && workbookPivotAxisFieldKey(ref);
      if (!key || !available.has(key) || selected.has(key)) {
        throw new WorkbookError("invalid-input", "分隔空行需要对应数据透视表的不同行字段。");
      }
      selected.add(key);
    }
    if (selected.size) rows = Object.freeze([...available.values()].filter(ref => selected.has(workbookPivotAxisFieldKey(ref)))
      .map(ref => Object.freeze(ref)));
  }
  const empty = copyCaption(display.empty, true);
  const error = copyCaption(display.error, false);
  if (rows || empty || error) return Object.freeze({ ...(rows && { blankRows: rows }), ...(empty && { empty }), ...(error && { error }) });
}

/** @param layout - Revised grouping and field placements. @param rows - Earlier report preference.
 * @returns The remaining preferences on this report's row axis. */
export function retainWorkbookPivotRowSeparators(layout: WorkbookPivotLayout, rows: WorkbookPivotReportPresentation["blankRows"]) {
  if (rows === undefined || typeof rows === "boolean") return rows;
  const available = new Set(workbookPivotAxisFields(layout, layout.rowFields).map(workbookPivotAxisFieldKey));
  return rows.filter(ref => available.has(workbookPivotAxisFieldKey(ref)));
}

const parseNumber = workbookNumberTextParser({ convertLeadingZeros: true });

/** @param setting - One replacement switch and text. @returns A typed literal, blank or disabled replacement. */
export function workbookPivotReplacement(setting?: WorkbookPivotResultCaption): number | string | null | undefined {
  if (!setting?.enabled) return undefined;
  if (!setting.text) return null;
  const parsed = parseNumber(setting.text);
  return parsed.kind === "value" ? parsed.value : setting.text;
}

/** @param presentation - Optional captions.
 * @returns A projection from a calculated value to the value stored in the worksheet. */
export function workbookPivotResultPresentation(presentation: WorkbookPivotReportPresentation | undefined) {
  const empty = workbookPivotReplacement(presentation?.empty) ?? null;
  const error = workbookPivotReplacement(presentation?.error);
  /** @param value - Underlying result. @returns A literal, retained error, or blank. */
  return (value: WorkbookPivotResultValue): WorkbookPivotResultValue =>
    value === null ? empty : error !== undefined && typeof value === "object" ? error : value;
}
