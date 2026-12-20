import {
  workbookLiteralResult,
  sameWorkbookChart,
  workbookColumns,
  type WorkbookAddress,
  type WorkbookCell,
  type WorkbookSnapshot
} from "@quirekit/workbook";
import type { XlsxWriteOptions } from "../../types";

/** @param snapshot - Saved data. @param options - Cache access for the same revision.
 * @returns Sparse lookup scoped to the sheets referenced by charts. */
export function snapshotPointReader(snapshot: WorkbookSnapshot, options: XlsxWriteOptions) {
  const sheets = new Map(snapshot.sheets.map(sheet => [sheet.id, sheet.cells]));
  const rows = new Map<string, Map<number, WorkbookCell>>();
  return {
    /** @param address - Source cell. @returns Stored input or formula value. */
    read(address: WorkbookAddress) {
      const { sheetId, row, column } = address;
      let inputs = rows.get(sheetId);
      if (!inputs) {
        inputs = new Map(sheets.get(sheetId)?.map(({ row, column, input }) => [row * workbookColumns + column, input]));
        rows.set(sheetId, inputs);
      }
      const input = inputs.get(row * workbookColumns + column);
      return { result: input?.kind === "formula" ? options.result?.(address) ?? { status: "unavailable" as const }
        : workbookLiteralResult(input ?? null), formula: input?.kind === "formula" };
    }
  };
}

/** @param left - Earlier checkpoint. @param right - New checkpoint. @returns Whether ordered chart definitions are equal. */
export function sameXlsxCharts(left: WorkbookSnapshot, right: WorkbookSnapshot): boolean {
  const before = left.charts ?? [], after = right.charts ?? [];
  return before.length === after.length && before.every((chart, index) => sameWorkbookChart(chart, after[index]!));
}
