import { copyWorkbookCell } from "../cell";
import { copyWorkbookAutoFilter } from "../../data/filter/index";
import { copyWorkbookWorksheetSorts } from "../../data/sort/state";
import type { WorkbookAppearance } from "../../presentation/types";
import { copyWorkbookDimensions } from "../../presentation/dimensions/spans";
import { copyWorkbookWorksheetView, defaultWorkbookWorksheetView } from "../../presentation/view/settings";
import { copyWorkbookDashboard } from "../../presentation/dashboard/model";
import { copyWorkbookReconciliationRule } from "../../data/assembly/reconciliation/rule";
import { WorkbookError } from "../error";
import { validateWorkbookAddress } from "../range";
import type { WorkbookCell, WorkbookSnapshot } from "../types";
import { copyWorksheetOrigin, isWorkbookWorksheetVisible, validateWorkbookWorksheetName, validateWorksheetId, workbookWorksheetTabColor,
  workbookWorksheetVisibility } from "../../structure/worksheets";
import type { StoredSheet } from "./types";

/**
 * Validates a checkpoint and copies its sparse sheets before opening the live store.
 * @param snapshot - Authored baseline from a host or journal.
 * @param appearance - Imported display settings retained for older checkpoints.
 * @returns Detached worksheets and workbook identity.
 */
export function hydrateWorkbookStore(snapshot: WorkbookSnapshot, appearance?: WorkbookAppearance) {
  if (snapshot.version !== 1 || !Number.isSafeInteger(snapshot.revision) || snapshot.revision < 0
    || snapshot.id.trim() === "" || snapshot.id.length > 255 || snapshot.name.trim() === ""
    || snapshot.name.length > 255 || snapshot.sheets.length === 0) {
    throw new WorkbookError("invalid-input", "A version 1 workbook needs an identity, name, nonnegative revision and at least one sheet.");
  }
  const { id, name, dateSystem } = snapshot;
  if (dateSystem !== undefined && dateSystem !== "1900" && dateSystem !== "1904") {
    throw new WorkbookError("invalid-input", "The workbook date system must be 1900 or 1904.");
  }
  const sheets = new Map<string, StoredSheet>();
  const names = new Set<string>();
  if (!snapshot.sheets.some(isWorkbookWorksheetVisible)) throw new WorkbookError("invalid-input", "Keep at least one visible worksheet in the workbook.");
  for (const sheet of snapshot.sheets) {
    validateWorksheetId(sheet.id);
    validateWorkbookWorksheetName(sheet.name);
    const canonicalName = sheet.name.toUpperCase();
    if (sheets.has(sheet.id) || names.has(canonicalName)) {
      throw new WorkbookError("invalid-input", `Duplicate worksheet identity or name: ${sheet.name}.`);
    }
    const rows: StoredSheet["rows"] = new Map();
    for (const cell of sheet.cells) {
      validateWorkbookAddress(cell);
      const row = rows.get(cell.row) ?? new Map<number, WorkbookCell>();
      if (row.has(cell.column)) throw new WorkbookError("invalid-input", `Duplicate cell in ${sheet.name}.`);
      row.set(cell.column, copyWorkbookCell(cell.input));
      rows.set(cell.row, row);
    }
    names.add(canonicalName);
    const visibility = workbookWorksheetVisibility(sheet.visibility);
    const tabColor = workbookWorksheetTabColor(sheet.tabColor);
    const identity = Object.freeze({
      id: sheet.id, name: sheet.name, ...(sheet.dashboard && { dashboard: copyWorkbookDashboard(sheet.dashboard, snapshot.sheets, sheet.id) }),
      ...(sheet.reconciliationRule && { reconciliationRule: copyWorkbookReconciliationRule(sheet.reconciliationRule) }),
      ...(visibility && { visibility }), ...(tabColor && { tabColor }), ...(sheet.origin && { origin: copyWorksheetOrigin(sheet.origin, sheet.id) })
    });
    const autoFilter = sheet.autoFilter && copyWorkbookAutoFilter(sheet.autoFilter, sheet.id);
    const sorts = copyWorkbookWorksheetSorts(sheet.sorts, sheet.id, autoFilter?.range);
    const fallback = appearance?.sheets.get(sheet.id)?.showGridlines === false
      ? { ...defaultWorkbookWorksheetView, showGridlines: false } : defaultWorkbookWorksheetView;
    const view = copyWorkbookWorksheetView(sheet.view ?? fallback);
    const dimensions = copyWorkbookDimensions(sheet.dimensions);
    sheets.set(sheet.id, { identity, rows, bounds: undefined, autoFilter, sorts, view, dimensions });
  }

  return { id, name, dateSystem, sheets };
}
