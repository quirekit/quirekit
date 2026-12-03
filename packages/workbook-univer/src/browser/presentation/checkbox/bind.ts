import type { Univer } from "@univerjs/core";
import { indexWorkbookCheckboxes, type WorkbookCheckboxChange, type WorkbookWorksheetPresentation } from "@quirekit/workbook";
import type { UniverGridWorkbook, WorkbookGridOptions } from "../../types";
import { refreshGridCellAppearance } from "../refresh";
import { installGridCheckboxControls } from "./controls";

/** @param univer - Services of the existing canvas. @param grid - Mounted workbook projection.
 * @param sheets - Initial sheet metadata. @param options - Workbench and edit authority.
 * @param ready - Whether the grid accepts interaction. @returns Range updates and cleanup for this canvas. */
export function bindGridCheckboxes(univer: Univer, grid: UniverGridWorkbook, sheets: readonly WorkbookWorksheetPresentation[], options: WorkbookGridOptions,
  ready: () => boolean) {
  const areas = new Map(sheets.flatMap(sheet => sheet.checkboxes?.length ? [[sheet.id, indexWorkbookCheckboxes(sheet.checkboxes)] as const] : []));
  let release = areas.size ? installGridCheckboxControls(univer, grid, areas, options, ready) : undefined;
  return {
    /** @param changes - Committed checkbox coverage, only for affected sheets. */
    update(changes: readonly WorkbookCheckboxChange[]): void {
      for (const { sheetId, after } of changes) {
        if (after.length) areas.set(sheetId, indexWorkbookCheckboxes(after));
        else areas.delete(sheetId);
      }
      if (areas.size && !release) release = installGridCheckboxControls(univer, grid, areas, options, ready);
      else if (!areas.size && release) { release(); release = undefined; }

      // Cached text and pixels may hold the previous widget state. Worksheets keep their geometry and selection.
      refreshGridCellAppearance(univer, grid, changes.map(({ sheetId }) => sheetId));
    },
    /** Releases the workbook-local keyboard and cell render handlers. */
    dispose(): void { release?.(); }
  };
}
