import { planWorkbookRangeOrder } from "../../data/sort/order";
import { copyWorkbookSortState } from "../../data/sort/state";
import type { WorkbookSortOptions } from "../../data/types";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange, workbookRangesOverlap, workbookRangeSize, workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { isWorkbookRowOrder } from "../../structure/positions";
import type { WorkbookRowOrder } from "../../structure/types";
import { workbookSortBody } from "../structure/tables";
import type { WorkbookReadContext } from "./types";

/** @param context - Current published revision. @param range - Sort target, potentially including its header.
 * @param options - Authored row sort keys. @param hiddenRows - Effective personal mask when supplied.
 * @returns A visual row order with no cell, history or room change. */
export function previewWorkbookRowSort(context: WorkbookReadContext, range: WorkbookRange, options: WorkbookSortOptions,
  hiddenRows?: readonly number[]): WorkbookRowOrder | undefined {
  const { workbook, assertOpen, cell, tableLayouts, filteredRows, colors, rowHiddenByLayout } = context;
  assertOpen();
  validateWorkbookRange(range);
  const { sheetId } = range;
  workbook.store.sheetName(sheetId);
  const body = workbookSortBody(range, options.header, tableLayouts(sheetId), true);
  if (body.startRow >= body.endRow) return;
  if (workbookRangeSize(body) > workbookTransactionCellLimit) {
    throw new WorkbookError("resource-limit", "个人排序每次最多排列十万个单元格，请缩小范围。");
  }
  if (workbook.mergedRanges(sheetId, body).length) {
    throw new WorkbookError("command-unavailable", "个人排序的范围含合并单元格，请调整范围。");
  }
  if (workbook.pivotTables().some(pivot => workbookRangesOverlap(pivot.output, body))) {
    throw new WorkbookError("command-unavailable", "请在透视表中使用字段排序。");
  }
  if (workbook.formulaSpills().some(spill => workbookRangesOverlap(spill.range, body))) {
    throw new WorkbookError("command-unavailable", "个人排序的范围含动态数组，请调整范围。");
  }
  const hidden = new Set(hiddenRows ?? filteredRows(sheetId));
  const state = copyWorkbookSortState({ ...options, range: body, axis: undefined });
  const order = planWorkbookRangeOrder(state, {
    visible: row => !hidden.has(row) && !rowHiddenByLayout(sheetId, row),
    result({ row, column }) {
      const { result } = cell(sheetId, row, column);
      if (result.status === "pending" || result.status === "unavailable") {
        throw new WorkbookError("calculation-unavailable", "请等待公式计算完成后重新应用排序。");
      }
      return result;
    },
    paint: (address, source) => colors(sheetId).paint(address, source),
    icon: address => colors(sheetId).icon(address)
  });
  if (order && isWorkbookRowOrder(order)) return order;
}
