import type { createWorkbookStore } from "../../model/store";
import { numberCell } from "../../model/store/numeric";
import { borrowCalculationInputs } from "../publication/inputs";
import type { WorkbookNumberOptions, WorkbookNumberPatch } from "./types";
import { resumeNumberTask } from "./schedule";

/** @param store - The previous revision under the writer lock.
 * @param patch - Entire private rectangle verified against the same revision.
 * @param check - Full scope, lifetime, cancellation and revision checks.
 * @param progress - Number of authored positions visited across the workbook.
 * @returns One expiring overlay and any interruption raised during a scheduled read. */
export function borrowNumberInputs(store: ReturnType<typeof createWorkbookStore>,
  { numericRange: target, after }: WorkbookNumberPatch, check: () => void, progress?: WorkbookNumberOptions["calculationProgress"]) {
  const width = target.endColumn - target.startColumn + 1;
  let processed = 0;
  let interrupted: { cause: unknown } | undefined;

  /** Preserve an authorization or cancellation error even if the calculator wraps or catches it. */
  function assertCurrent(): void {
    if (interrupted) throw interrupted.cause;
  }

  /** @returns Another input batch only after processing any intervening cancellation or permission change. */
  async function pause(): Promise<void> {
    assertCurrent();
    try {
      progress?.(processed);
      await resumeNumberTask();
      check();
    } catch (cause) {
      interrupted = { cause };
      throw cause;
    }
  }

  const inputs = borrowCalculationInputs(store, pause, (sheetId, visit) => {
    const edited = sheetId === target.sheetId;
    return (row, column, input) => {
      processed++;
      if (edited && row >= target.startRow && row <= target.endRow && column >= target.startColumn && column <= target.endColumn) {
        visit(row, column, numberCell(after[(row - target.startRow) * width + column - target.startColumn]!));
      } else visit(row, column, input);
    };
  });
  return { ...inputs, assertCurrent };
}
