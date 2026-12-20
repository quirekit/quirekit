import { copyWorkbookTableResults } from "../../data/assembly/copies";
import { prepareWorkbookAdvancedFilterCopy } from "../../data/assembly/filter/advanced";
import { planWorkbookTableAssembly } from "../../data/assembly/plan";
import type { WorkbookTableAssemblyAction, WorkbookTableReader } from "../../data/assembly/types";
import { planWorkbookDataCleanup } from "../../data/cleanup/plan";
import { readWorkbookPivotCache } from "../../data/pivot/cache";
import { pageWorkbookDuplicates } from "../../data/duplicate-frequency/count";
import { WorkbookError } from "../../model/error";
import { copyWorkbookCellFormat } from "../../presentation/format";
import { staleRevision } from "../request";
import { workbookTableVisibility } from "../structure/assembly/reader";
import type { WorkbookDataQueries, WorkbookReadContext } from "./types";

/**
 * Projects table, cleanup and report reads against the same calculations as the grid.
 * @param context - Session read authority.
 * @param sortRestriction - Retained source restriction on partial row reordering.
 * @returns Read-only previews and workbook copies.
 */
export function createWorkbookDataQueries(
  context: WorkbookReadContext, sortRestriction: (sheetId: string) => string | undefined
): WorkbookDataQueries {
  const { workbook, assertOpen, cell, filteredRows, rowHiddenByLayout, columnHiddenByLayout, readAxisDimension } = context;

  /** @param action - Table operation consuming the data. @param viewRows - Reviewed personal filter rows, when applicable.
   * @returns Read authority and an isolated visibility index for one table operation. */
  function tableReader(action: WorkbookTableAssemblyAction, viewRows?: readonly number[]): WorkbookTableReader {
    const rows = viewRows && (action.kind === "exportFilterResults" || action.kind === "copyWorksheetTables") ? () => viewRows : filteredRows;
    const pendingSummary = action.kind === "createSummaryReport" && workbook.formulaPendingRevision() !== undefined;
    return {
      dateSystem: workbook.dateSystem,
      worksheets: workbook.store.worksheetList, sheetName: workbook.store.sheetName, input: workbook.store.get,
      occupied: address => Boolean(workbook.store.get(address) ?? workbook.hyperlink(address)),
      *inputRows(range) { for (const { row } of workbook.store.inputsInRange(range)) yield row; },
      mergeRecipe: sheetId => workbook.tableMergeRecipes().find(recipe => recipe.output.sheetId === sheetId),
      pivotTable: id => workbook.pivotTables().find(table => table.id === id.toLowerCase()),
      /** @param address - Eligible source cell. @returns Its value unless the summary would freeze a stale formula. */
      result({ sheetId, row, column }) {
        const source = cell(sheetId, row, column);
        if (pendingSummary && (source.input?.kind === "formula" || source.spill)) return { status: "pending" };
        return source.result;
      },
      formatResult: workbook.calculation.formatResult,
      hyperlinkLabel: address => workbook.hyperlink(address)?.display,
      format: address => copyWorkbookCellFormat(workbook.formats.resolve(address)),
      hidden: workbookTableVisibility(rows, rowHiddenByLayout),
      columnHidden: columnHiddenByLayout,
      mergedRanges: range => workbook.mergedRanges(range.sheetId, range)
    };
  }

  return {
    /** @param range - Pivot data source including its headers. @returns The current pivot source cache. */
    readPivotSource(range) {
      assertOpen();
      workbook.store.sheetName(range.sheetId);
      return readWorkbookPivotCache(range, address => cell(address.sheetId, address.row, address.column).result, {
        dateSystem: workbook.dateSystem, numberFormat: address => workbook.formats.resolve(address)?.numberFormat
      });
    },
    /** @param range - Source cells. @param options - Counting and pagination settings. @returns A page of repeated values. */
    duplicateFrequencies(range, options = {}) {
      assertOpen();
      workbook.store.sheetName(range.sheetId);
      return pageWorkbookDuplicates(range, options, ({ sheetId, row, column }) => cell(sheetId, row, column).result);
    },
    /** @param range - Data to preview. @param action - Intended cleanup. @returns Its checked effect. */
    previewDataCleanup(range, action) {
      assertOpen();
      const { sheetId } = range;
      const hideFilteredRows = action.kind === "deduplicateRows" || action.kind === "fillFromExamples" || action.kind === "highlightDuplicateRows";
      const hidden = hideFilteredRows && !action.options.includeHidden
        ? new Set(filteredRows(sheetId)) : undefined;
      const { preview, order } = planWorkbookDataCleanup(Object.freeze({ ...range }), action, {
        dateSystem: workbook.dateSystem, sheetName: workbook.store.sheetName,
        input: workbook.store.get, result: ({ sheetId, row, column }) => cell(sheetId, row, column).result,
        background: address => workbook.formats.resolve(address).background ?? undefined,
        hasSpill: address => Boolean(workbook.formulaSpillAt(address)),
        spillRange: address => workbook.formulaSpillAt(address)?.range,
        covered: address => workbook.mergeIndex(address.sheetId).covered(address),
        mergedRanges: target => workbook.mergedRanges(target.sheetId, target),
        hidden: row => hidden?.has(row) === true || rowHiddenByLayout(sheetId, row),
        intersectsMerge: target => workbook.mergedRanges(target.sheetId, target).length > 0
      });
      const restriction = order && sortRestriction(sheetId);
      if (restriction) throw new WorkbookError("command-unavailable", restriction);
      return preview;
    },
    /** @returns Saved assembly rules for generated worksheets. */
    tableMergeRecipes() { assertOpen(); return workbook.tableMergeRecipes(); },
    /** @param range - Source selection. @param action - Assembly operation. @param viewRows - Personal hidden rows. @returns A preview of placement and results. */
    previewTableAssembly(range, action, viewRows) {
      assertOpen();
      return planWorkbookTableAssembly(range, action, tableReader(action, viewRows)).preview;
    },
    /** @param range - Source selection. @param action - Assembly operation. @returns The preview after required formulas settle. */
    async evaluateTableAssembly(range, action) {
      assertOpen();
      const reader = tableReader(action);
      if (action.kind !== "copyAdvancedFilterResults") return planWorkbookTableAssembly(range, action, reader).preview;
      const revision = workbook.revision;
      const plan = prepareWorkbookAdvancedFilterCopy(range, action.options, reader);
      const matches = plan.probes.length ? await workbook.calculation.testFilterFormulas(plan.probes) : [];
      assertOpen();
      if (revision !== workbook.revision) throw staleRevision();
      return plan.complete(matches).preview;
    },
    /** @param range - Source selection. @param action - Copy policy. @param viewRows - Personal hidden rows. @returns Detached tables and resources for export. */
    tableAssemblyCopies(range, action, viewRows) {
      assertOpen();
      return copyWorkbookTableResults(range, action, tableReader(action, viewRows), {
        dimension: readAxisDimension, hyperlink: workbook.hyperlink, imageAsset: workbook.imageAsset
      });
    },
  };
}
