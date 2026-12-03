import type { WorkbookTableReader } from "../../../data/assembly/types";
import type { WorkbookAddress } from "../../../model/types";
import { copyWorkbookCellFormat, resolveWorkbookCellFormat, sourceWorkbookStyleId } from "../../../presentation/format";
import type { WorkbookCellFormat, WorkbookSheetAppearance } from "../../../presentation/types";
import type { WorkbookDimensionAxis } from "../../../presentation/dimensions/types";
import type { createWorkbookOverlay } from "../../overlay";
import type { WorkbookDraftSource } from "../../types";
import { draftDataResult } from "../../calculation/draft-result";
import { replaceWorkbookTableFormat } from "./format";

/** @param filters - Current filters. @param manuallyHidden - Independently hidden rows.
 * @returns Row reader that indexes each filter mask once per operation. */
export function workbookTableVisibility(
  filters: (sheetId: string) => readonly number[], manuallyHidden: WorkbookTableReader["hidden"]
): WorkbookTableReader["hidden"] {
  const hidden = new Map<string, Set<number>>();
  return (sheetId, row) => {
    let rows = hidden.get(sheetId);
    if (!rows) {
      rows = new Set(filters(sheetId));
      hidden.set(sheetId, rows);
    }
    return rows.has(row) || manuallyHidden(sheetId, row);
  };
}

/** @param overlay - Sparse data and worksheet identities at the current step.
 * @param source - Base layouts and calculation. @param layout - Geometry already moved by preceding commands.
 * @param filter - Staged filters. @param hiddenByLayout - Staged manual visibility. @param merges - Staged merge queries.
 * @param inputsChanged - Whether published formula results may be stale. @param includeSpills - Sample derived cells in visible reports.
 * @param mergeRecipe - Finds a previously saved merge in this private draft. @param pivotTable - Finds a prepared or committed PivotTable.
 * @returns Consistent inputs for an assembly command. */
export function createWorkbookDraftTableReader(overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource,
  layout: ReadonlyMap<string, WorkbookSheetAppearance>, filter: (sheetId: string) => readonly number[],
  hiddenByLayout: (sheetId: string, axis: WorkbookDimensionAxis, index: number) => boolean,
  merges: WorkbookTableReader["mergedRanges"], inputsChanged: boolean, includeSpills = false,
  mergeRecipe: WorkbookTableReader["mergeRecipe"] = sheetId => source.tableMergeRecipes().find(recipe => recipe.output.sheetId === sheetId),
  pivotTable: WorkbookTableReader["pivotTable"] = id => source.pivotTables().find(table => table.id === id.toLowerCase())) {
  const base = source.appearance();
  const appearance = base && { ...base, sheets: new Map([...base.sheets, ...layout]) };
  /** @param address - Current cell coordinates. @returns Its imported style below authored changes. */
  function styleBasis(address: WorkbookAddress) {
    return appearance?.styles[sourceWorkbookStyleId(appearance, address)] ?? appearance?.normal;
  }
  return {
    dateSystem: source.dateSystem,
    worksheets: overlay.worksheetList, sheetName: overlay.sheetName, input: address => overlay.get(address).input,
    occupied(address) {
      const { input, hyperlink } = overlay.get(address);
      return Boolean(input ?? hyperlink);
    },
    *inputRows(range) { for (const { row } of overlay.inputsInRange(range)) yield row; },
    mergeRecipe, pivotTable,
    result: address => draftDataResult(overlay, source, address, inputsChanged, includeSpills),
    formatResult: source.formatResult,
    hyperlinkLabel: address => overlay.get(address).hyperlink?.display,
    format(address: WorkbookAddress) {
      return copyWorkbookCellFormat(resolveWorkbookCellFormat(styleBasis(address), overlay.get(address).format));
    },
    /** @param address - Existing output cell. @param format - Replacement style.
     * @returns Authored replacement relative to retained XLSX styles. */
    replaceFormat(address: WorkbookAddress, format: WorkbookCellFormat | null) {
      return replaceWorkbookTableFormat(styleBasis(address), appearance?.normal, format);
    },
    hidden: workbookTableVisibility(filter, (sheetId, row) => hiddenByLayout(sheetId, "row", row)),
    columnHidden: (sheetId, column) => hiddenByLayout(sheetId, "column", column),
    mergedRanges: merges
  } satisfies WorkbookTableReader & { replaceFormat(address: WorkbookAddress, format: WorkbookCellFormat | null): WorkbookCellFormat | null };
}
