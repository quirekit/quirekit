import type { ICellData } from "@univerjs/core";
import { workbookColumns, type WorkbookAddress, type WorkbookSession } from "@quirekit/workbook";
import { toGridCell } from "../values";

/** @returns A sparse index of authored formulas and the last values projected to the grid. */
export function createGridFormulaProjection() {
  const sheets = new Map<string, Map<number, Pick<ICellData, "f" | "v" | "t">>>();

  /** @param address - Formula position. @param data - Committed grid payload, or null to release a former formula. */
  function record({ sheetId, row, column }: WorkbookAddress, data: ICellData | null): void {
    const position = row * workbookColumns + column;
    let formulas = sheets.get(sheetId);
    if (!data?.f) {
      formulas?.delete(position);
      if (formulas?.size === 0) sheets.delete(sheetId);
      return;
    }
    if (!formulas) {
      formulas = new Map();
      sheets.set(sheetId, formulas);
    }
    const { f, v, t } = data;
    formulas.set(position, { f, v, t });
  }

  return {
    record,
    /** @param session - Published values. @param write - Visual mutation for a result that changed. */
    refresh(session: WorkbookSession, write: (address: WorkbookAddress, data: ICellData) => void): void {
      for (const [sheetId, formulas] of sheets) for (const [position, previous] of formulas) {
        const address = { sheetId, row: Math.floor(position / workbookColumns), column: position % workbookColumns };
        const { input, result } = session.readCell(address);
        const data = toGridCell(input, result);
        if (data && (previous.f !== data.f || previous.v !== data.v || previous.t !== data.t)) {
          record(address, data);
          write(address, data);
        }
      }
    }
  };
}
