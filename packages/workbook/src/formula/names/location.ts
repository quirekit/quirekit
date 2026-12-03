import type { WorkbookRange } from "../../model/types";
import type { WorkbookSession } from "../../session/types";
import type { WorkbookDefinedNameTarget } from "./types";

/** @param workbook - Committed cell results. @param target - Stored name definition.
 * @returns Its current navigable range, including the extent of a published dynamic array. */
export function readWorkbookNamedRange(workbook: Pick<WorkbookSession, "readCell">, target: WorkbookDefinedNameTarget): WorkbookRange | undefined {
  if (target.kind !== "range") return undefined;
  if (!target.spill) return target.range;
  const { sheetId, startRow: row, startColumn: column } = target.range;
  const cell = workbook.readCell({ sheetId, row, column });
  if (cell.input?.kind !== "formula" || cell.result.status === "error" && cell.result.code === "#SPILL!") return undefined;
  return cell.spill;
}
