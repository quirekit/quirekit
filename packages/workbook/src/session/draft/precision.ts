import { WorkbookError } from "../../model/error";
import { workbookTransactionCellLimit } from "../../model/range";
import type { WorkbookCell, WorkbookRange } from "../../model/types";
import { sourceWorkbookCellAppearance } from "../../presentation/table/styles/source";
import type { WorkbookAppearance, WorkbookSheetAppearance } from "../../presentation/types";
import type { createWorkbookOverlay } from "../overlay";
import type { WorkbookDraftCell, WorkbookDraftSource } from "../types";

/** @param source - Number formatter and original appearance. @param layout - Staged worksheet appearance.
 * @returns A normalizer for authored numbers in the current draft. */
export function createWorkbookDraftPrecision(source: Pick<WorkbookDraftSource, "roundDisplayedNumber" | "appearance">,
  layout: ReadonlyMap<string, WorkbookSheetAppearance>) {
  const original = source.appearance();
  const positioned = new WeakMap<WorkbookSheetAppearance, WorkbookAppearance>();
  /** @param cell - Input and format at the intended destination. @returns The input to use for displayed precision. */
  return function roundInput({ address, input, format }: WorkbookDraftCell): WorkbookCell | null {
    if (input?.kind !== "value" || typeof input.value !== "number" || !source.roundDisplayedNumber) return input;
    let pattern = format?.numberFormat;
    if (pattern === undefined && original) {
      const sheet = layout.get(address.sheetId);
      let appearance = original;
      if (sheet) {
        appearance = positioned.get(sheet) ?? { ...original, sheets: new Map([[address.sheetId, sheet]]) };
        positioned.set(sheet, appearance);
      }
      pattern = sourceWorkbookCellAppearance(appearance, address)?.numberFormat;
    }
    const value = source.roundDisplayedNumber(input.value, pattern);
    return value === input.value ? input : Object.freeze({ ...input, value });
  };
}

/** @param overlay - Candidate with writes from any preceding commands. @param round - Effective numeric precision.
 * @param scopes - Authorized worksheets in their draft coordinates. */
export function roundWorkbookDraftNumbers(overlay: ReturnType<typeof createWorkbookOverlay>,
  round: ReturnType<typeof createWorkbookDraftPrecision>, scopes: readonly WorkbookRange[]): void {
  let changed = 0;
  for (const scope of scopes) {
    for (const { row, column, input } of overlay.inputsInRange(scope)) {
      if (input.kind !== "value" || typeof input.value !== "number") continue;
      const cell = overlay.get({ sheetId: scope.sheetId, row, column });
      const rounded = round(cell);
      if (rounded === cell.input) continue;
      if (++changed > workbookTransactionCellLimit) {
        throw new WorkbookError("resource-limit", "Too many stored numbers would change at displayed precision.");
      }
      overlay.set({ ...cell, input: rounded });
    }
  }
}
