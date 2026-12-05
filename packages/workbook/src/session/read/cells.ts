import { findWorkbookCells } from "../../data/search/read";
import { workbookFilterHidesRows } from "../../data/visibility";
import { validateWorkbookAddress, validateWorkbookRange, workbookRangeSize } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import { readWorkbookRange } from "../../queries/read";
import { locateWorkbookCells } from "../../queries/location/locate";
import { detectWorkbookDataRegion } from "../../queries/region";
import { aggregateWorkbookRows, sliceWorkbookRows } from "../../queries/table";
import type { WorkbookCellQueries, WorkbookReadContext } from "./types";

/**
 * Reads individual cells and ranges through the shared calculation and style projection.
 * @param context - Session read authority.
 * @returns Cell projections, search, and range queries.
 */
export function createWorkbookCellQueries(context: WorkbookReadContext): WorkbookCellQueries {
  const { workbook, assertOpen, cell, query: reader, colors, conditionalColors, conditionalIcon, filteredRows,
    rowHiddenByLayout, columnHiddenByLayout } = context;

  /** @param range - Verified worksheet selection. @returns The anchor when the selection is exactly one merged cell. */
  function formatRange(range: WorkbookRange): WorkbookRange {
    if (workbookRangeSize(range) === 1) return range;
    const first = { ...range, endRow: range.startRow, endColumn: range.startColumn };
    const merge = workbook.mergedRanges(range.sheetId, first)[0];
    return merge && merge.startRow === range.startRow && merge.startColumn === range.startColumn
      && merge.endRow === range.endRow && merge.endColumn === range.endColumn ? first : range;
  }

  return {
    /** @param address - Anchor cell. @returns Adjacent authored or calculated data. */
    dataRegion(address) {
      assertOpen();
      const { sheetId } = address;
      const occupied = workbook.store.occupied(sheetId);
      return detectWorkbookDataRegion(address, (row, column) => occupied(row, column) || !!workbook.formulaSpillAt({ sheetId, row, column }));
    },
    /** @param address - Physical cell. @returns Its input and current result. */
    readCell(address) {
      assertOpen();
      validateWorkbookAddress(address);
      return cell(address.sheetId, address.row, address.column);
    },
    /** @param range - Logical rectangle. @returns Authored cells at their current coordinates. */
    *readInputCells(range) {
      assertOpen();
      validateWorkbookRange(range);
      for (const { row, column } of workbook.store.inputsInRange(range)) yield cell(range.sheetId, row, column);
    },
    /** @param address - Physical cell. @returns Its resolved format. */
    readFormat(address) {
      assertOpen();
      validateWorkbookAddress(address);
      workbook.store.sheetName(address.sheetId);
      return workbook.formats.resolve(address);
    },
    /** @param address - Logical worksheet cell. @returns Available conditional color overrides for display. */
    readConditionalColors(address) {
      assertOpen();
      validateWorkbookAddress(address);
      workbook.store.sheetName(address.sheetId);
      return conditionalColors(address);
    },
    /** @param address - Logical worksheet cell. @returns Its highest-priority icon and value visibility. */
    readConditionalIcon(address) {
      assertOpen();
      validateWorkbookAddress(address);
      workbook.store.sheetName(address.sheetId);
      return conditionalIcon(address);
    },
    /** @param address - Physical cell. @returns The icon used for sorting or filtering. */
    readDataIcon(address) {
      assertOpen();
      validateWorkbookAddress(address);
      workbook.store.sheetName(address.sheetId);
      return colors(address.sheetId).icon(address) ?? null;
    },
    /** @param address - Logical worksheet cell. @param source - Requested color layer. @returns Its paint for data comparisons. */
    readDataColor(address, source) {
      assertOpen();
      validateWorkbookAddress(address);
      workbook.store.sheetName(address.sheetId);
      return colors(address.sheetId).paint(address, source);
    },
    /** @param range - Selection. @param filter - Optional hidden rows. @returns Its common or mixed alignment settings. */
    readAlignment(range, filter = filteredRows(range.sheetId)) {
      assertOpen();
      validateWorkbookRange(range);
      workbook.store.sheetName(range.sheetId);
      return workbook.formats.readAlignment(formatRange(range), filter);
    },
    /** @param range - Selection. @param filter - Optional hidden rows. @returns Its common or mixed font settings. */
    readSelectionFont(range, filter = filteredRows(range.sheetId)) {
      assertOpen();
      validateWorkbookRange(range);
      workbook.store.sheetName(range.sheetId);
      return workbook.formats.readSelectionFont(formatRange(range), filter);
    },
    /** @param address - Physical cell. @param filter - Optional hidden rows. @returns Whether filters or layout hide it. */
    isCellHidden({ sheetId, row, column }, filter = filteredRows(sheetId)) {
      assertOpen();
      return rowHiddenByLayout(sheetId, row) || columnHiddenByLayout(sheetId, column)
        || workbookFilterHidesRows({
          sheetId, startRow: row, endRow: row, startColumn: column, endColumn: column
        }, filter);
    },
    /** @param range - Physical range. @param options - Query limits and included fields. @returns Its bounded projection. */
    readRange(range, options = {}) { assertOpen(); return readWorkbookRange(reader, range, options); },
    /** @param ranges - Search scopes. @param options - Search criteria. @param formatValue - Optional display projection. @returns Matches at the current revision. */
    findCells(ranges, options, formatValue) {
      assertOpen();
      const { revision, store, calculation } = workbook;
      return { revision, matches: findWorkbookCells(ranges, options, store.inputsInRange, calculation.read, formatValue) };
    },
    /** @param anchor - Query origin. @param query - Location criteria. @param rows - Personal hidden rows. @returns Matching cell ranges. */
    locateCells(anchor, query, rows) {
      assertOpen();
      const { sheetId } = anchor;
      const { store } = workbook;
      store.sheetName(sheetId);
      const hidden = query.kind === "visible" ? new Set(rows ?? filteredRows(sheetId)) : undefined;
      /** @returns Authored bounds expanded to cover calculated array results. */
      function used(): WorkbookRange | null {
        let bounds = store.inputBounds(sheetId);
        for (const { range } of workbook.formulaSpills()) if (range.sheetId === sheetId) {
          bounds = bounds ? { sheetId, startRow: Math.min(bounds.startRow, range.startRow), startColumn: Math.min(bounds.startColumn, range.startColumn),
            endRow: Math.max(bounds.endRow, range.endRow), endColumn: Math.max(bounds.endColumn, range.endColumn) } : range;
        }
        return bounds;
      }
      return locateWorkbookCells(anchor, query, {
        used,
        /** @returns The final used row and column, including cells with format only. */
        last() {
          const inputs = used(), format = workbook.formats.lastCell(sheetId);
          return { sheetId, row: Math.max(inputs?.endRow ?? 0, format?.row ?? 0), column: Math.max(inputs?.endColumn ?? 0, format?.column ?? 0) };
        },
        region: address => detectWorkbookDataRegion(address, store.occupied(sheetId)),
        *inputs(scope) { for (const { row, column } of store.inputsInRange(scope)) yield cell(sheetId, row, column); },
        cell: ({ row, column }) => cell(sheetId, row, column),
        merges: scope => workbook.mergedRanges(sheetId, scope),
        validations: scope => workbook.dataValidations(sheetId, scope),
        *comments(scope) { for (const thread of workbook.commentThreadsIn(scope)) yield thread.cell; },
        rowHidden: row => hidden?.has(row) === true || rowHiddenByLayout(sheetId, row),
        columnHidden: column => columnHiddenByLayout(sheetId, column)
      });
    },
    /** @param request - Row query and page bounds. @returns Matching rows and the query revision. */
    slice(request) { assertOpen(); return sliceWorkbookRows(reader, request); },
    /** @param request - Grouping and measures. @returns Aggregated values at the current revision. */
    aggregate(request) { assertOpen(); return aggregateWorkbookRows(reader, request); }
  };
}
