import { sameWorkbookCell } from "./cell";
import { describeWorkbookAutoFilter } from "../data/filter/index";
import type { WorkbookWorksheetSortChange, WorkbookWorksheetSorts } from "../data/sort/types";
import type { WorkbookAutoFilter, WorkbookFilterChange } from "../data/types";
import type { WorkbookAppearance } from "../presentation/types";
import { emptyWorkbookDimensions, hasWorkbookDimensions } from "../presentation/dimensions/spans";
import type { WorkbookWorksheetDimensions, WorkbookWorksheetDimensionChange } from "../presentation/dimensions/types";
import { defaultWorkbookWorksheetView } from "../presentation/view/settings";
import type { WorkbookWorksheetView, WorkbookWorksheetViewChange } from "../presentation/view/types";
import { copyWorkbookDashboard, sameWorkbookDashboard } from "../presentation/dashboard/model";
import { copyWorkbookReconciliationRule, sameWorkbookReconciliationRule } from "../data/assembly/reconciliation/rule";
import { WorkbookError } from "./error";
import { workbookInputsInRange } from "./sparse-inputs";
import type { WorkbookAddress, WorkbookCell, WorkbookCellChange, WorkbookRange, WorkbookSheet, WorkbookSheetSummary, WorkbookSnapshot, WorkbookStoredCell, WorkbookWorksheetPresentation } from "./types";
import type { WorkbookWorksheetIdentity } from "../structure/types";
import { isWorkbookWorksheetVisible, workbookWorksheetTabColor, workbookWorksheetVisibility } from "../structure/worksheets";
import { hydrateWorkbookStore } from "./store/hydrate";
import type { StoredSheet } from "./store/types";

/**
 * Builds and owns the mutable committed state of one session.
 * @param snapshot - Validated-format input checkpoint.
 * @param appearance - Initial source display data for compatibility with older checkpoints.
 * @returns Internal storage, isolated from the input object and drafts.
 */
export function createWorkbookStore(snapshot: WorkbookSnapshot, appearance?: WorkbookAppearance) {
  const { id, name, dateSystem, sheets } = hydrateWorkbookStore(snapshot, appearance);

  /**
   * @param sheetId - Requested member of this workbook.
   * @returns Its private sparse storage.
   */
  function sheet(sheetId: string): StoredSheet {
    const stored = sheets.get(sheetId);
    if (!stored) throw new WorkbookError("unknown-sheet", `Worksheet ${sheetId} does not exist.`);
    return stored;
  }

  /** @param sheetId - Worksheet to locate within. @returns Bounds of its authored inputs, cached until an input changes. */
  function inputBounds(sheetId: string): WorkbookRange | null {
    const stored = sheet(sheetId);
    if (stored.bounds === undefined) stored.bounds = usedRange(sheetId, stored.rows);
    return stored.bounds && { ...stored.bounds };
  }

  return {
    id,
    name,
    inputBounds,
    /**
     * @param address - Point on a worksheet.
     * @returns Canonical input or blank.
     */
    get(address: WorkbookAddress): WorkbookCell | null {
      return sheet(address.sheetId).rows.get(address.row)?.get(address.column) ?? null;
    },
    /** @param range - Validated scope on one sheet. @returns Live authored inputs in the range. */
    inputsInRange(range: WorkbookRange) { return workbookInputsInRange(sheet(range.sheetId).rows, range); },
    /** @param sheetId - Worksheet to read. @param visit - Synchronous consumer of each populated coordinate. */
    visitInputs(sheetId: string, visit: (row: number, column: number, input: WorkbookCell) => void): void {
      for (const [row, columns] of sheet(sheetId).rows) for (const [column, input] of columns) visit(row, column, input);
    },
    /** @param sheetId - Worksheet with authored inputs. @returns Sparse filled-position lookup for a single query. */
    occupied(sheetId: string): (row: number, column: number) => boolean {
      const { rows } = sheet(sheetId);
      return (row, column) => rows.get(row)?.has(column) === true;
    },
    /** @param sheetId - Worksheet identity. @returns The active filter for a live sheet. */
    autoFilter(sheetId: string): WorkbookAutoFilter | null { return sheets.get(sheetId)?.autoFilter ?? null; },
    /** @param changes - Validated updates of the effective filter and visible mask. */
    applyFilters(changes: readonly WorkbookFilterChange[]): void {
      for (const { sheetId, after } of changes) sheet(sheetId).autoFilter = after ?? undefined;
    },
    /** @param sheetId - Worksheet identity. @returns Saved criteria for this sheet. */
    sorts(sheetId: string): WorkbookWorksheetSorts | null { return sheets.get(sheetId)?.sorts ?? null; },
    /** @param changes - Validated successor criteria to publish atomically. */
    applySorts(changes: readonly WorkbookWorksheetSortChange[]): void {
      for (const { sheetId, after } of changes) sheet(sheetId).sorts = after;
    },
    /** @param sheetId - Worksheet identity. @returns Saved settings or the normal default for a new sheet. */
    worksheetView(sheetId: string): WorkbookWorksheetView { return sheets.get(sheetId)?.view ?? defaultWorkbookWorksheetView; },
    /** @param changes - Validated view state to install with the revision. */
    applyViews(changes: readonly WorkbookWorksheetViewChange[]): void {
      for (const { sheetId, after } of changes) sheet(sheetId).view = after;
    },
    /** @param sheetId - Worksheet identity. @returns Dimension overrides or empty for a new worksheet. */
    worksheetDimensions(sheetId: string): WorkbookWorksheetDimensions { return sheets.get(sheetId)?.dimensions ?? emptyWorkbookDimensions; },
    /** @param changes - Checked dimension states to publish at this revision. */
    applyDimensions(changes: readonly WorkbookWorksheetDimensionChange[]): void {
      for (const { sheetId, after } of changes) sheet(sheetId).dimensions = after;
    },
    /** @param directory - New metadata in the existing sheet order. @returns A checked installation that leaves sparse storage in place. */
    stageWorksheetMetadata(directory: readonly WorkbookWorksheetIdentity[]): () => void {
      const current = [...sheets.values()];
      if (!directory.some(isWorkbookWorksheetVisible) || directory.length !== current.length) {
        throw new WorkbookError("invalid-input", "Worksheet visibility requires the current directory and a visible sheet.");
      }
      const updated = new Map<StoredSheet, WorkbookWorksheetIdentity>();
      for (const [index, next] of directory.entries()) {
        const stored = current[index]!;
        const { visibility: before, dashboard: earlier, tabColor: previousColor, reconciliationRule: previousRule, ...identity } = stored.identity;
        if (identity.id !== next.id || identity.name !== next.name) throw new WorkbookError("stale-revision", "Worksheet metadata belongs to another directory.");
        const visibility = workbookWorksheetVisibility(next.visibility);
        const tabColor = workbookWorksheetTabColor(next.tabColor);
        const dashboard = sameWorkbookDashboard(earlier, next.dashboard) ? earlier
          : next.dashboard && copyWorkbookDashboard(next.dashboard, directory, next.id);
        const reconciliationRule = sameWorkbookReconciliationRule(previousRule, next.reconciliationRule) ? previousRule
          : next.reconciliationRule && copyWorkbookReconciliationRule(next.reconciliationRule);
        if (before !== visibility || dashboard !== earlier || previousColor !== tabColor || reconciliationRule !== previousRule) {
          updated.set(stored, Object.freeze({ ...identity, ...(visibility && { visibility }), ...(dashboard && { dashboard }),
            ...(tabColor && { tabColor }), ...(reconciliationRule && { reconciliationRule }) }));
        }
      }
      return () => { for (const [stored, identity] of updated) stored.identity = identity; };
    },
    /**
     * @param changes - Validated patch for the current state.
     */
    apply(changes: readonly WorkbookCellChange[]): void {
      for (const { address, before, after } of changes) {
        if (sameWorkbookCell(before, after)) continue;
        const stored = sheet(address.sheetId);
        const { rows } = stored;
        stored.bounds = undefined;
        const row = rows.get(address.row);
        if (after === null) {
          row?.delete(address.column);
          if (row?.size === 0) rows.delete(address.row);
        } else if (row) {
          row.set(address.column, after);
        } else {
          rows.set(address.row, new Map([[address.column, after]]));
        }
      }
    },
    /**
     * @returns Worksheet names and bounds without serializing cell contents.
     */
    directory(): WorkbookSheetSummary[] {
      return [...sheets].map(([sheetId, stored]) => {
        const { name, visibility, dashboard, tabColor, reconciliationRule } = stored.identity;
        return { id: sheetId, name, ...(visibility && { visibility }), ...(tabColor && { tabColor }), usedRange: inputBounds(sheetId),
          ...(dashboard && { dashboardComponents: dashboard.components.length }),
          ...(reconciliationRule && { reconciliationRule }),
          ...(stored.autoFilter && { autoFilter: describeWorkbookAutoFilter(stored.autoFilter) }),
          ...(stored.sorts && { sorts: stored.sorts }),
          ...(stored.view !== defaultWorkbookWorksheetView && { view: stored.view }) };
      });
    },
    /** @returns Current directory metadata without reading any cell contents. */
    worksheetList(): WorkbookWorksheetIdentity[] { return [...sheets.values()].map(entry => entry.identity); },
    /** @returns Initial layout and rules in worksheet order, independent of the stored inputs. */
    worksheetPresentations(): WorkbookWorksheetPresentation[] {
      return Array.from(sheets.values(), stored => ({ ...stored.identity, ...worksheetSettings(stored) }));
    },
    /** @param sheetId - Stable worksheet identity. @returns Its metadata if it is still present. */
    worksheetIdentity(sheetId: string): WorkbookWorksheetIdentity | undefined { return sheets.get(sheetId)?.identity; },
    /**
     * @param revision - Current committed revision.
     * @returns A detached checkpoint with stable cell order.
     */
    snapshot(revision: number): WorkbookSnapshot {
      const result: WorkbookSheet[] = [];
      for (const stored of sheets.values()) {
        const { rows } = stored;
        const cells: WorkbookStoredCell[] = [];
        // Only the coordinates need sorting. Append the stored inputs directly in canonical order.
        for (const row of [...rows.keys()].sort(comparePositions)) {
          const columns = rows.get(row)!;
          for (const column of [...columns.keys()].sort(comparePositions)) cells.push({ row, column, input: columns.get(column)! });
        }
        result.push({ ...stored.identity, cells, ...worksheetSettings(stored) });
      }
      return { version: 1, revision, id, name, ...(dateSystem === undefined ? {} : { dateSystem }), sheets: result };
    },
    /** @param sheetId - Stable worksheet identity. @returns The worksheet's display name. */
    sheetName(sheetId: string): string {
      return sheet(sheetId).identity.name;
    }
  };
}

/** @param stored - Worksheet state at the published revision. @returns Authored settings shared by the display and checkpoint. */
function worksheetSettings({ autoFilter, sorts, view, dimensions }: StoredSheet): Pick<WorkbookWorksheetPresentation, "autoFilter" | "sorts" | "view" | "dimensions"> {
  return { ...(autoFilter && { autoFilter }), ...(sorts && { sorts }), ...(view !== defaultWorkbookWorksheetView && { view }),
    ...(hasWorkbookDimensions(dimensions) && { dimensions }) };
}

/** @param left - First row or column index. @param right - Second index. @returns Numeric worksheet order. */
function comparePositions(left: number, right: number): number {
  return left - right;
}

/**
 * @param sheetId - Worksheet identity.
 * @param rows - Sparse rows of authored cells.
 * @returns Used bounds or null for a blank sheet.
 */
function usedRange(sheetId: string, rows: StoredSheet["rows"]): WorkbookRange | null {
  if (rows.size === 0) return null;
  let startRow = Infinity;
  let startColumn = Infinity;
  let endRow = -1;
  let endColumn = -1;
  for (const [row, columns] of rows) {
    startRow = Math.min(startRow, row);
    endRow = Math.max(endRow, row);
    for (const column of columns.keys()) {
      startColumn = Math.min(startColumn, column);
      endColumn = Math.max(endColumn, column);
    }
  }
  return { sheetId, startRow, endRow, startColumn, endColumn };
}
