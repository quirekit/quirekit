import { CellValueType, type ICellData } from "@univerjs/core";
import { extractFormulaError } from "@univerjs/engine-formula";
import type { WorkbookCell, WorkbookCellResult } from "@quirekit/workbook";

/**
 * Converts authored input to Univer's sparse cell data, clearing any previous formula or cache.
 * @param input - Stored input or blank.
 * @returns Payload for the projection's model mutation.
 */
export function toUniverCell(input: WorkbookCell | null): ICellData | null {
  if (input === null) return null;
  if (input.kind === "formula") return { f: input.formula, v: null, t: null };
  if (input.kind === "image") return { f: null, v: "#VALUE!", t: CellValueType.STRING };
  if (input.kind === "error") return { f: null, v: input.code, t: CellValueType.STRING };
  const { value } = input;
  if (typeof value === "boolean") return { f: null, v: value ? 1 : 0, t: CellValueType.BOOLEAN };
  return { f: null, v: value, t: typeof value === "number" ? CellValueType.NUMBER : CellValueType.FORCE_STRING };
}

/**
 * @param cell - Calculated cell data from the worksheet model.
 * @returns Readable result for a scalar formula.
 */
export function fromUniverResult(cell: ICellData | null): WorkbookCellResult {
  if (!cell || cell.v == null) return { status: "unavailable" };
  if (cell.t === CellValueType.BOOLEAN) return { status: "value", value: cell.v === 1 || cell.v === true };
  const error = cell.t === CellValueType.FORCE_STRING ? null : extractFormulaError(cell);
  if (error) return { status: "error", code: error };
  const { v } = cell;
  if (typeof v === "string" || typeof v === "boolean" || typeof v === "number" && Number.isFinite(v)) {
    return { status: "value", value: v };
  }
  return { status: "unavailable" };
}
