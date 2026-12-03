import { workbookLiteralResult } from "../../model/cell";
import { WorkbookError } from "../../model/error";
import type { WorkbookAddress, WorkbookCellResult } from "../../model/types";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftSource } from "../types";

/** @param overlay - Current authored values. @param source - Calculations for the previous checkpoint.
 * @param address - Comparison cell. @param inputsChanged - Whether the formula result may be outdated.
 * @param includeSpills - Sample calculated cells without an input. @returns Resolved value or spreadsheet error. */
export function draftDataResult(
  overlay: ReturnType<typeof createWorkbookOverlay>, source: WorkbookDraftSource, address: WorkbookAddress,
  inputsChanged: boolean, includeSpills = false
): WorkbookCellResult {
  const { input } = overlay.get(address);
  if (input?.kind !== "formula" && (input || !includeSpills || !source.formulaSpillAt(address))) return workbookLiteralResult(input);
  const result = !inputsChanged && source.result(address);
  if (!result || result.status === "pending" || result.status === "unavailable") {
    throw new WorkbookError("calculation-unavailable", "Commit edits and wait for formula results before using them as data criteria.");
  }
  return result;
}
