import { CellValueType, type ICellData } from "@univerjs/core";
import type { WorkbookCellResult } from "@quirekit/workbook";

/** @param result - Published scalar or error. @returns Native value fields to seed alongside the formula. */
export function toUniverResultData(result: WorkbookCellResult | undefined): Pick<ICellData, "v" | "t"> {
  if (result?.status === "error") return { v: result.code, t: CellValueType.STRING };
  if (result?.status !== "value" || result.value === null) return { v: null, t: null };
  const { value } = result;
  if (typeof value === "boolean") return { v: value ? 1 : 0, t: CellValueType.BOOLEAN };
  return { v: value, t: typeof value === "number" ? CellValueType.NUMBER : CellValueType.FORCE_STRING };
}
