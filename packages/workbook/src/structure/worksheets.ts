import { WorkbookError } from "../model/error";
import { workbookColumns, workbookRows } from "../model/range";
import type { WorkbookRange } from "../model/types";
import { copyWorkbookPositionEdit, validateWorkbookPositionEdit, workbookPositionEdits, workbookPositionLog } from "./positions";
import type { WorkbookWorksheetChange, WorkbookWorksheetIdentity, WorkbookWorksheetLocation, WorkbookWorksheetOrigin,
  WorkbookWorksheetVisibility } from "./types";

/** @param id - Current or retired workbook-scoped worksheet identity. */
export function validateWorksheetId(id: string): void {
  if (typeof id !== "string" || id.trim() === "" || id.length > 255) {
    throw new WorkbookError("invalid-input", "Provide a nonempty worksheet identity up to 255 characters.");
  }
}

/** @param name - Excel sheet name, including names read from an existing workbook. */
export function validateWorkbookWorksheetName(name: string): void {
  if (typeof name !== "string" || !name.trim() || name.length > 31
    || /[\\/?:*\[\]\u0000-\u001f]/u.test(name) || name.startsWith("'") || name.endsWith("'")) {
    throw new WorkbookError("invalid-input", "Use a worksheet name of up to 31 characters without \\, /, ?, :, *, brackets, control characters or an outer apostrophe.");
  }
}

/** @param origin - Source lineage from a serialized worksheet. @param id - Owner of the lineage.
 * @returns Detached lineage usable in the retained source and view projections. */
export function copyWorksheetOrigin(origin: WorkbookWorksheetOrigin, id: string): WorkbookWorksheetOrigin {
  validateWorksheetId(origin.sheetId);
  if (origin.sheetId === id) throw new WorkbookError("invalid-input", "A worksheet cannot copy its own source identity.");
  const edits = workbookPositionEdits(origin).map(edit => {
    validateWorkbookPositionEdit(edit);
    if (edit.sheetId !== id) throw new WorkbookError("invalid-input", "A copied worksheet has an invalid source position.");
    return copyWorkbookPositionEdit(edit);
  });
  return Object.freeze({ sheetId: origin.sheetId, axisSplices: Object.freeze([]), ...workbookPositionLog(edits) });
}

/** @param id - Affected worksheet. @returns Entire worksheet write scope, independent of occupied bounds. */
export function worksheetWriteRange(id: WorkbookWorksheetIdentity["id"]): WorkbookRange {
  return Object.freeze({ sheetId: id, startRow: 0, startColumn: 0, endRow: workbookRows - 1, endColumn: workbookColumns - 1 });
}

/** @param worksheet - Directory metadata. @returns Whether the sheet belongs in normal navigation. */
export function isWorkbookWorksheetVisible(worksheet: Pick<WorkbookWorksheetIdentity, "visibility">): boolean {
  return worksheet.visibility === undefined || worksheet.visibility === "visible";
}

/** @param visibility - Imported or persisted worksheet state. @returns Canonical hidden state, with visible omitted. */
export function workbookWorksheetVisibility(visibility: unknown): Exclude<WorkbookWorksheetVisibility, "visible"> | undefined {
  if (visibility === "hidden" || visibility === "veryHidden") return visibility;
  if (visibility !== undefined && visibility !== "visible") throw new WorkbookError("invalid-input", "Unknown worksheet visibility.");
}

/** Opaque sRGB color accepted at the worksheet command boundary. */
export const workbookWorksheetTabColorPattern = "^#[0-9A-Fa-f]{6}$";
const worksheetTabColor = new RegExp(workbookWorksheetTabColorPattern, "u");

/** @param color - Imported or authored tab color. @returns An uppercase opaque sRGB color or no color. */
export function workbookWorksheetTabColor(color: unknown): string | undefined {
  if (color === undefined) return;
  if (typeof color !== "string" || !worksheetTabColor.test(color)) {
    throw new WorkbookError("invalid-input", "Enter a worksheet tab color in #RRGGBB format.");
  }
  return color.toUpperCase();
}

/** @param sheet - Stable worksheet identity and visibility. @param index - Physical directory position.
 * @returns A reversible location record. */
export function workbookWorksheetLocation(sheet: WorkbookWorksheetIdentity, index: number): WorkbookWorksheetLocation {
  return Object.freeze({ name: sheet.name, index, ...(sheet.visibility && { visibility: sheet.visibility }),
    ...(sheet.dashboard && { dashboard: sheet.dashboard }), ...(sheet.tabColor && { tabColor: sheet.tabColor }),
    ...(sheet.reconciliationRule && { reconciliationRule: sheet.reconciliationRule }) });
}

/** @param change - Published directory operation. @returns Whether it changes only the worksheet's display state. */
export function isWorkbookWorksheetVisibilityChange({ before, after }: WorkbookWorksheetChange): boolean {
  return Boolean(before && after && before.index === after.index && before.name === after.name && before.visibility !== after.visibility);
}

/** @param change - Published worksheet operation. @returns Whether it can be installed without rebuilding the worksheet grid or calculation. */
export function isWorkbookWorksheetMetadataChange({ before, after }: WorkbookWorksheetChange): boolean {
  return Boolean(before && after && before.index === after.index && before.name === after.name);
}

/** @param selected - Previous active worksheet, if any. @param changes - Changes in publication order.
 * @param current - Complete remaining worksheet order. @returns The active visible worksheet at the new revision. */
export function resolveActiveWorkbookWorksheet(
  selected: string | null, changes: readonly WorkbookWorksheetChange[], current: readonly WorkbookWorksheetIdentity[]
): string | undefined {
  const existing = current.findIndex(sheet => sheet.id === selected);
  const active = current[existing];
  if (active && isWorkbookWorksheetVisible(active)) return active.id;
  const index = active ? existing : changes.find(change => change.sheetId === selected && !change.after)?.before?.index ?? 0;
  const after = current.find((sheet, position) => position >= index && isWorkbookWorksheetVisible(sheet));
  if (after) return after.id;
  for (let position = Math.min(index, current.length) - 1; position >= 0; position--) {
    const sheet = current[position]!;
    if (isWorkbookWorksheetVisible(sheet)) return sheet.id;
  }
}
