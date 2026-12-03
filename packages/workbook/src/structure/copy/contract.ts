import { WorkbookError } from "../../model/error";
import { validateWorkbookAddress, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookAxisAppearance } from "../../presentation/types";
import type { WorkbookAxisCopy, WorkbookAxisSplice } from "../types";

/** @param value - Native style identifier stored in a position log. @returns Whether it can address the retained style table. */
function styleIndex(value: number): boolean { return Number.isSafeInteger(value) && value >= 0; }

/** @param value - Detached native dimension metadata. @returns Whether it can be represented by the renderer and XLSX. */
function validAppearance(value: WorkbookAxisAppearance): boolean {
  return Boolean(value && typeof value === "object" && (value.style === undefined || styleIndex(value.style))
    && (value.size === undefined || Number.isFinite(value.size) && value.size >= 0)
    && (value.hidden === undefined || typeof value.hidden === "boolean") && (value.autoHeight === undefined || value.autoHeight === true));
}

/** @param splice - Validated insertion bounds. @param axisLength - Length of the selected worksheet axis. */
export function validateWorkbookAxisCopy(splice: WorkbookAxisSplice, axisLength: number): void {
  const copy = splice.copy;
  if (copy === undefined) return;
  if (!copy || splice.kind !== "insert" || typeof copy.sheetId !== "string" || !copy.sheetId
    || !Number.isSafeInteger(copy.index) || copy.index < 0 || copy.index + splice.count > axisLength) {
    throw new WorkbookError("invalid-input", "Copied rows or columns must originate in a valid worksheet interval.");
  }
  const layout = copy.layout;
  if (layout === undefined) return;
  const row = splice.axis === "row";
  if (!layout || !Array.isArray(layout.cells) || (layout.rows !== undefined && (!row || !Array.isArray(layout.rows)))
    || (layout.columns !== undefined && (row || !Array.isArray(layout.columns)))) {
    throw new WorkbookError("invalid-input", "Invalid copied worksheet layout.");
  }
  if (layout.cells.length + (layout.rows?.length ?? 0) + (layout.columns?.length ?? 0) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "复制的行列包含过多原生格式，请缩小范围。");
  }
  /** @param index - Target position in the copied axis. @returns Whether it stays within the new band. */
  const inside = (index: number) => Number.isSafeInteger(index) && index >= splice.index && index < splice.index + splice.count;
  for (const cell of layout.cells) {
    if (!cell || typeof cell !== "object") throw new WorkbookError("invalid-input", "Invalid copied cell style.");
    validateWorkbookAddress(cell);
    if (!inside(cell[splice.axis]) || !styleIndex(cell.style)) throw new WorkbookError("invalid-input", "Copied styles must stay inside the inserted band.");
  }
  if (layout.rows?.some(entry => !entry || !inside(entry.index) || !validAppearance(entry.appearance))
    || layout.columns?.some(entry => !entry || !inside(entry.first) || !inside(entry.last) || entry.first > entry.last || !validAppearance(entry))) {
    throw new WorkbookError("invalid-input", "Copied dimensions must stay inside the inserted band.");
  }
}

/** @param copy - Validated detached source records. @returns A frozen copy suitable for position history. */
export function freezeWorkbookAxisCopy({ sheetId, index, layout }: WorkbookAxisCopy): WorkbookAxisCopy {
  return Object.freeze({ sheetId, index, ...(layout && { layout: Object.freeze({
    cells: Object.freeze(layout.cells.map(({ row, column, style }) => Object.freeze({ row, column, style }))),
    ...(layout.rows?.length && { rows: Object.freeze(layout.rows.map(({ index, appearance }) => Object.freeze({
      index, appearance: Object.freeze({ ...appearance })
    }))) }),
    ...(layout.columns?.length && { columns: Object.freeze(layout.columns.map(column => Object.freeze({ ...column }))) })
  }) }) });
}
