import { workbookLiteralResult } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import { formatWorkbookRange } from "../../model/range";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookTableDatum, WorkbookTableInputRows, WorkbookTableReader } from "./types";

/** Filler for a column absent from the source and therefore unable to link back. */
export const missingTableDatum: WorkbookTableDatum = Object.freeze({ value: Object.freeze({ status: "value", value: null }) });

/**
 * @param range - Validated input rectangle.
 * @param reader - Cells and visibility from one revision.
 * @param headers - Number of leading title rows.
 * @param includeHidden - Whether filtered or manually hidden body rows participate.
 * @param rectangle - Preserve empty positions and published spill values in a detached copy.
 * @returns Typed data and each actual source cell for link and format materialization.
 */
export function readWorkbookTable(
  range: WorkbookRange, reader: WorkbookTableReader, headers: number, includeHidden: boolean, rectangle: boolean
): WorkbookTableInputRows {
  const { sheetId, startRow, endRow, startColumn, endColumn } = range;
  const titleRows: WorkbookTableDatum[][] = [], data: WorkbookTableDatum[][] = [];
  if (headers > endRow - startRow + 1) {
    throw new WorkbookError("invalid-input", `The title rows exceed the height of ${reader.sheetName(sheetId)} ${formatWorkbookRange(range)}.`);
  }
  let skipped = 0;
  for (let row = startRow; row <= endRow; row++) {
    const title = row < startRow + headers;
    if (!title && !includeHidden && reader.hidden(sheetId, row)) { skipped++; continue; }
    const cells: WorkbookTableDatum[] = [];
    let occupied = false;
    for (let column = startColumn; column <= endColumn; column++) {
      const source = { sheetId, row, column };
      const input = reader.input(source);
      // Images in a detached rectangle are carried as attachments rather than their scalar calculation fallback.
      const result = rectangle && input?.kind === "image" ? missingTableDatum.value
        : rectangle || input?.kind === "formula" ? reader.result(source) : workbookLiteralResult(input);
      if (result.status !== "value" && result.status !== "error") {
        throw new WorkbookError("calculation-unavailable", "Calculate the source formulas before preparing the tables.");
      }
      const label = rectangle && result.status === "value" && result.value === null ? reader.hyperlinkLabel(source) : undefined;
      const value = label ? { status: "value" as const, value: label } : result;
      occupied ||= input !== null;
      cells.push({ source, value });
    }
    if (title) titleRows.push(cells);
    else if (occupied || rectangle) data.push(cells);
    else skipped++;
  }
  return { range, headers: titleRows, data, skipped };
}
