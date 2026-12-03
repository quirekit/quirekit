import { readWorkbookColorChoices } from "../../data/colors";
import { readWorkbookIconChoices } from "../../data/icons";
import { resolveWorkbookFilter } from "../../data/filter/apply";
import { workbookLiteralResult } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { validateWorkbookRange } from "../../model/range";
import type { WorkbookFilteringQueries, WorkbookReadContext } from "./types";

/**
 * Reads the layout and formula results used in filter and sort previews.
 * @param context - Session read authority.
 * @returns Filter previews, shared row visibility and criteria choices.
 */
export function createWorkbookFilteringQueries(context: WorkbookReadContext): WorkbookFilteringQueries {
  const { workbook, assertOpen, colors, filteredRows, columnHiddenByLayout, rowHiddenByLayout } = context;

  return {
    /** @param sheetId - Worksheet identity. @returns Its committed worksheet filter. */
    autoFilter(sheetId) { assertOpen(); workbook.store.sheetName(sheetId); return workbook.store.autoFilter(sheetId); },
    /** @param range - Filter target. @param columns - Criteria by column. @param reference - Optional fixed local date. @returns The resulting row visibility. */
    previewFilter(range, columns, reference) {
      assertOpen();
      const { sheetId } = range;
      workbook.store.sheetName(sheetId);
      return resolveWorkbookFilter(range, columns, {
        dateSystem: workbook.dateSystem,
        /** @param row - Data row. @param column - Criteria column. @returns Published data for the same criteria as a filter transaction. */
        result(row, column) {
          const address = { sheetId, row, column };
          const input = workbook.store.get(address);
          if (input?.kind !== "formula") return workbookLiteralResult(input);
          const result = workbook.calculation.read(address);
          if (result.status === "pending" || result.status === "unavailable") {
            throw new WorkbookError("calculation-unavailable", "请等待公式计算完成后重新应用筛选。");
          }
          return result;
        },
        /** @param row - Data row. @param column - Criteria column. @returns Its current effective format. */
        format(row, column) { return workbook.formats.resolve({ sheetId, row, column }); },
        /** @param row - Data row. @param column - Criteria column. @param source - Cell paint channel. @returns Its comparable paint. */
        paint(row, column, source) { return colors(sheetId).paint({ sheetId, row, column }, source); },
        /** @param row - Data row. @param column - Criteria column. @returns Its current icon or null. */
        icon(row, column) { return colors(sheetId).icon({ sheetId, row, column }) ?? null; }
      }, reference);
    },
    filteredRows,
    /** @param range - Filter column. @returns Displayed icons available to filter. */
    filterIconChoices(range) {
      assertOpen();
      const { sheetId, startColumn: column } = range;
      workbook.store.sheetName(sheetId);
      const { icon } = colors(sheetId);
      return readWorkbookIconChoices(range, row => icon({ sheetId, row, column }) ?? null);
    },
    /** @param range - Sort key range. @param axis - Axis being sorted. @returns Icons from visible positions. */
    sortIconChoices(range, axis = "row") {
      assertOpen();
      const { sheetId, startColumn, startRow } = range;
      workbook.store.sheetName(sheetId);
      const { icon } = colors(sheetId);
      if (axis === "column") return readWorkbookIconChoices(range, column => columnHiddenByLayout(sheetId, column)
        ? undefined : icon({ sheetId, row: startRow, column }) ?? null, axis);
      const hidden = new Set(filteredRows(sheetId));
      return readWorkbookIconChoices(range, row => {
        if (hidden.has(row) || rowHiddenByLayout(sheetId, row)) return undefined;
        return icon({ sheetId, row, column: startColumn }) ?? null;
      });
    },
    /** @param range - Filter column. @param source - Paint channel. @returns Colors available to filter. */
    filterColorChoices(range, source) {
      assertOpen();
      validateWorkbookRange(range);
      const { sheetId, startColumn: column } = range;
      workbook.store.sheetName(sheetId);
      const { paint } = colors(sheetId);
      return readWorkbookColorChoices(range, source, row => paint({ sheetId, row, column }, source));
    },
    /** @param range - Sort key range. @param source - Paint channel. @param axis - Axis being sorted. @returns Colors from visible positions. */
    sortColorChoices(range, source, axis = "row") {
      assertOpen();
      const { sheetId, startColumn, startRow } = range;
      workbook.store.sheetName(sheetId);
      const { paint } = colors(sheetId);
      if (axis === "column") return readWorkbookColorChoices(range, source, column => columnHiddenByLayout(sheetId, column)
        ? undefined : paint({ sheetId, row: startRow, column }, source), axis);
      const hidden = new Set(filteredRows(sheetId));
      return readWorkbookColorChoices(range, source, row => {
        if (hidden.has(row) || rowHiddenByLayout(sheetId, row)) return undefined;
        return paint({ sheetId, row, column: startColumn }, source);
      });
    },
  };
}
