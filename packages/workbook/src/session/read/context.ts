import type { WorkbookAutoFilter } from "../../data/types";
import { combineWorkbookFilteredRows } from "../../data/visibility";
import { workbookLiteralResult } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCellRead } from "../../model/types";
import { resolveWorkbookDimension } from "../../presentation/dimensions/resolve";
import { workbookDimensionAt } from "../../presentation/dimensions/spans";
import type { WorkbookDimensionAxis } from "../../presentation/dimensions/types";
import { workbookOutlineHides } from "../../presentation/outline/model";
import type { WorkbookSourceTable } from "../../presentation/table/styles/types";
import { workbookAxisLength } from "../../structure/map";
import type { WorkbookQueryReader } from "../../queries/types";
import type { openWorkbookPublication } from "../publication/runtime";
import { createWorkbookSessionColors, readWorkbookConditionalColors } from "../calculation/colors";

const noStructuredTables: readonly WorkbookSourceTable[] = Object.freeze([]);

/**
 * Binds sparse reads, filter caches and formula-aware formatting to one session.
 * @param workbook - Published authority for live reads or an isolated candidate.
 * @param assertOpen - Rejects reads after the session or candidate expires.
 * @returns Shared readers for cell, table and filter queries.
 */
export function createWorkbookReadContext(
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>, assertOpen: () => void
) {
  const masks = new Map<string, { filter: WorkbookAutoFilter | null; tables: readonly WorkbookSourceTable[]; rows: readonly number[] }>();
  const colors = createWorkbookSessionColors(workbook);

  /** @param sheetId - Live worksheet. @returns Cached logical rows hidden by its filters. */
  function filteredRows(sheetId: string): readonly number[] {
    assertOpen();
    const filter = workbook.store.autoFilter(sheetId);
    const tables = tableLayouts(sheetId);
    const cached = masks.get(sheetId);
    if (cached?.filter === filter && cached.tables === tables) return cached.rows;
    const rows = combineWorkbookFilteredRows([filter, ...tables.map(table => table.filter?.value)]);
    masks.set(sheetId, { filter, tables, rows });
    return rows;
  }

  /**
   * @param sheetId - Stable worksheet identity.
   * @param row - Absolute zero-based row.
   * @param column - Absolute zero-based column.
   * @returns Authored and projected cell for a verified location.
   */
  function cell(sheetId: string, row: number, column: number): WorkbookCellRead {
    const address = { sheetId, row, column };
    const input = workbook.store.get(address);
    const spill = workbook.formulaSpillAt(address)?.range;
    const result = input?.kind === "formula" || spill
      ? workbook.calculation.read(address)
      : workbookLiteralResult(input);
    const hyperlink = workbook.hyperlink(address);
    const savedInputsMatch = input?.kind === "formula" && input.savedCalculation
      ? workbook.calculation.savedInputsMatch(address) : undefined;
    return { row, column, input, result, ...(savedInputsMatch !== undefined && { savedInputsMatch }),
      ...(spill && { spill }), ...(hyperlink && { hyperlink }) };
  }

  const reader: WorkbookQueryReader = {
    get revision() { return workbook.revision; },
    checkSheet: id => workbook.store.sheetName(id),
    cell,
    format: address => workbook.formats.resolve(address),
    conditionalColors, conditionalIcon
  };
  /** @param address - Physical cell. @returns Available displayed glyph at the current revision. */
  function conditionalIcon(address: WorkbookAddress) {
    try { return colors(address.sheetId).icon(address); }
    catch (error) {
      if (!(error instanceof WorkbookError) || error.code !== "calculation-unavailable") throw error;
      return undefined;
    }
  }
  /** @param address - Physical cell. @returns Available conditional color overrides at the current revision. */
  function conditionalColors(address: WorkbookAddress) {
    return readWorkbookConditionalColors(colors(address.sheetId), address);
  }

  /** @param sheetId - Worksheet owner. @param row - Row under evaluation. @returns Its hidden state from layout, excluding filters. */
  function rowHiddenByLayout(sheetId: string, row: number): boolean {
    const dimensions = workbook.store.worksheetDimensions(sheetId);
    const override = workbookDimensionAt(dimensions.rows, row)?.hidden;
    return workbookOutlineHides(dimensions.outline?.row, row)
      || (override ?? workbook.appearance()?.sheets.get(sheetId)?.rows.get(row)?.hidden ?? false);
  }

  /** @param sheetId - Worksheet owner. @param axis - Dimension axis. @param index - Axis coordinate.
   * @returns The resolved dimension from the current checkpoint and source layout. */
  function readAxisDimension(sheetId: string, axis: WorkbookDimensionAxis, index: number) {
    assertOpen();
    workbook.store.sheetName(sheetId);
    if (axis !== "row" && axis !== "column" || !Number.isSafeInteger(index) || index < 0 || index >= workbookAxisLength(axis)) {
      throw new WorkbookError("invalid-input", "Select a valid row or column position.");
    }
    return resolveWorkbookDimension(workbook.appearance()?.sheets.get(sheetId), workbook.store.worksheetDimensions(sheetId), axis, index);
  }
  /** @param sheetId - Worksheet owner. @param column - Column position. @returns Manual or outline visibility of the column. */
  function columnHiddenByLayout(sheetId: string, column: number): boolean {
    return readAxisDimension(sheetId, "column", column).hidden
      || workbookOutlineHides(workbook.store.worksheetDimensions(sheetId).outline?.column, column);
  }

  /** @param sheetId - Worksheet identity. @returns Its current table layouts, with a stable empty value for filter caching. */
  function tableLayouts(sheetId: string): readonly WorkbookSourceTable[] {
    return workbook.appearance()?.sheets.get(sheetId)?.tables ?? noStructuredTables;
  }

  return {
    workbook, assertOpen, colors, cell, query: reader, conditionalColors, conditionalIcon, filteredRows, tableLayouts,
    rowHiddenByLayout, columnHiddenByLayout, readAxisDimension
  };
}
