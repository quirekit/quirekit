import type { WorkbookPresentationRead, WorkbookSession } from "@quirekit/workbook";

/** @param session - The workbook that owns the grid's data.
 * @returns Layout and sparse source compatible with existing host-provided sessions. */
export function readGridPresentation(session: WorkbookSession): WorkbookPresentationRead {
  const source = session.readPresentation?.();
  if (source) return source;

  const saved = session.snapshot();
  return {
    ...saved,
    sheets: saved.sheets.map(({ cells, ...metadata }) => metadata),
    /** @param sheetId - Worksheet to project. @param visit - Consumer of each populated coordinate. */
    visitInputs(sheetId, visit) {
      for (const { row, column, input } of saved.sheets.find(sheet => sheet.id === sheetId)?.cells ?? []) {
        const result = input.kind === "formula" ? session.readCell({ sheetId, row, column }).result : undefined;
        visit(row, column, input, result);
      }
    }
  };
}
