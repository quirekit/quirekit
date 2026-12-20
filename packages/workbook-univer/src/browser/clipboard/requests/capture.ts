import { visibleWorkbookRowRanges, workbookFilterHidesRows, workbookRangeSize, workbookTransactionCellLimit,
  type WorkbookRange } from "@quirekit/workbook";
import { sourceGridStrips } from "../../row-view/coordinates";
import { canCopyGridSelection, gridSelectionEditAreas } from "../../selection/areas";
import type { WorkbookGridOptions } from "../../types";
import { clipboardCapacityMessage, copyGridClipboard } from "../payload";
import type { GridClipboardSelection, GridClipboardWrite } from "../types";
import { visibleClipboardAxis } from "../placement/visibility";
import { headingContent } from "./headings";

/** @param options - Mounted workbook. @param rows - Filter mask for the source sheet.
 * @returns Cell and heading copy helpers shared by keyboard and menu gestures. */
export function createClipboardCapture(options: WorkbookGridOptions, rows: (sheetId: string) => readonly number[]) {
  const { workbook } = options;
  /** @param original - Target rectangle. @param cut - Whether removal follows a successful copy. @param selected - Current full selection.
   * @returns Native and typed formats with exactly the copied rows. */
  function capture(original: WorkbookRange, cut: boolean, selected?: GridClipboardSelection):
    (GridClipboardWrite & { source: WorkbookRange }) | undefined {
    let range = original;
    const filter = rows(range.sheetId);
    if (cut && options.filterView?.rowProjection?.(range.sheetId)?.affects(range)) {
      throw new Error("剪切涉及个人排序，请切回默认视图后剪切。");
    }
    if (selected?.ranges) {
      if (cut) throw new Error("剪切需要一个连续的选区。");
      if (!canCopyGridSelection(selected)) throw new Error("请选择具有相同列范围的区域进行复制。");
    }
    if (cut && workbookFilterHidesRows(range, filter)) throw new Error("剪切区域包含筛选隐藏的行，请选择连续可见的区域。");
    if (cut && workbook.hasHiddenDimensions(range)) throw new Error("剪切区域含隐藏或折叠的行列，请选择连续可见的区域。");
    if (selected?.axis && !selected.ranges) {
      const content = headingContent(options, original, selected.axis, filter, cut);
      if (!content) return { source: original, text: "", data: "" };
      range = content;
    }
    if (cut && workbookRangeSize(range) > workbookTransactionCellLimit / 2) throw new Error(clipboardCapacityMessage);
    const bands = selected?.ranges ? [...gridSelectionEditAreas(selected, filter)].sort((a, b) => a.startRow - b.startRow)
      : visibleWorkbookRowRanges(range, filter);
    // Drop hidden coordinates before projecting the personal order or reading any input, link, style or image.
    const columns = visibleClipboardAxis(workbook, range, "column");
    if (!columns.length) return;
    let remaining = Math.floor(workbookTransactionCellLimit / columns.length);
    const ranges: WorkbookRange[] = [];
    for (const band of bands) {
      const visible = visibleClipboardAxis(workbook, band, "row", remaining + 1);
      if (visible.length > remaining) throw new Error(clipboardCapacityMessage);
      remaining -= visible.length;
      for (let i = 0; i < visible.length; i++) {
        const startRow = visible[i]!;
        while (visible[i + 1] === visible[i]! + 1) i++;
        for (const part of sourceGridStrips(options.filterView, { ...band, startRow, endRow: visible[i]! })) ranges.push(part);
      }
    }
    if (!ranges.length) return;
    const payload = copyGridClipboard(ranges, workbook, workbookTransactionCellLimit, {
      cut, normal: options.appearance?.normal, columns
    });
    return { ...payload, source: range };
  }

  return { capture };
}
