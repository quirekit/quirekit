import type { WorkbookCellChange, WorkbookSheet, WorkbookSnapshot, WorkbookStoredCell } from "../../model/types";
import type { WorkbookStoredFormat } from "../../presentation/types";
import { hasWorkbookDimensions } from "../../presentation/dimensions/spans";
import { sameWorkbookWorksheetView } from "../../presentation/view/settings";
import type { WorkbookWorksheetIdentity } from "../../structure/types";
import { draftCellKey } from "../overlay";
import type { WorkbookDraft } from "../types";

/** @param basis - Published checkpoint. @param directory - Worksheet order after the transaction.
 * @param changes - Reversible edits, already validated. @param revision - Target revision. @param settings - Staged worksheet metadata.
 * @returns Detached workbook input for the staged calculation and cell stores. */
export function materializeWorksheetSnapshot(
  basis: WorkbookSnapshot, directory: readonly WorkbookWorksheetIdentity[], changes: readonly WorkbookCellChange[], revision: number,
  settings: Pick<WorkbookDraft, "filterChanges" | "sortChanges" | "viewChanges" | "dimensionChanges" | "conditionalFormatChanges">
): WorkbookSnapshot {
  const originals = new Map(basis.sheets.map(sheet => [sheet.id, sheet]));
  const bySheet = new Map<string, WorkbookCellChange[]>();
  for (const change of changes) {
    const pending = bySheet.get(change.address.sheetId) ?? [];
    pending.push(change);
    bySheet.set(change.address.sheetId, pending);
  }
  const { id, name, dateSystem } = basis;
  const filterBySheet = new Map(settings.filterChanges?.map(({ sheetId, after }) => [sheetId, after]));
  const sortsBySheet = new Map(settings.sortChanges?.map(({ sheetId, after }) => [sheetId, after]));
  const viewBySheet = new Map(settings.viewChanges?.map(({ sheetId, after }) => [sheetId, after]));
  const dimensionsBySheet = new Map(settings.dimensionChanges?.map(({ sheetId, after }) => [sheetId, after]));
  const conditionsBySheet = new Map(settings.conditionalFormatChanges?.map(({ sheetId, after }) => [sheetId, after]));
  return {
    version: 1, revision, id, name, ...(dateSystem && { dateSystem }), ...(basis.externalLinks && { externalLinks: basis.externalLinks }),
    sheets: directory.map(identity => {
      const original = originals.get(identity.id);
      const autoFilter = filterBySheet.has(identity.id) ? filterBySheet.get(identity.id) : original?.autoFilter;
      const sorts = sortsBySheet.has(identity.id) ? sortsBySheet.get(identity.id) : original?.sorts;
      const view = viewBySheet.get(identity.id) ?? original?.view;
      const dimensions = dimensionsBySheet.get(identity.id) ?? original?.dimensions;
      const conditionalFormats = conditionsBySheet.get(identity.id) ?? original?.conditionalFormats;
      return { ...applyWorksheetCells(identity, original, bySheet.get(identity.id) ?? []), ...(autoFilter && { autoFilter }),
        ...(sorts && { sorts }),
        ...(!sameWorkbookWorksheetView(view) && { view }), ...(hasWorkbookDimensions(dimensions) && { dimensions }),
        ...(conditionalFormats?.length && { conditionalFormats }) };
    })
  };
}

/** @param identity - Staged directory metadata. @param source - Published worksheet if it existed.
 * @param changes - Edits to this worksheet. @returns Staged sheet including authored formats. */
function applyWorksheetCells(
  identity: WorkbookWorksheetIdentity, source: WorkbookSheet | undefined, changes: readonly WorkbookCellChange[]
): WorkbookSheet {
  if (!changes.length) return { ...identity, cells: source?.cells ?? [], ...(source?.formats && { formats: source.formats }) };
  const cells = new Map<number, WorkbookStoredCell>(source?.cells.map(cell => [draftCellKey(cell), cell]));
  const formats = new Map<number, WorkbookStoredFormat>(source?.formats?.map(cell => [draftCellKey(cell), cell]));
  for (const { address, after, format } of changes) {
    const { row, column } = address;
    const key = draftCellKey(address);
    if (after) cells.set(key, { row, column, input: after });
    else cells.delete(key);
    if (!format) continue;
    if (format.after) formats.set(key, { row, column, format: format.after });
    else formats.delete(key);
  }
  return { ...identity, cells: [...cells.values()], ...(formats.size && { formats: [...formats.values()] }) };
}
