import { WorkbookError } from "../../model/error";
import type { WorkbookCell, WorkbookPresentationMetadata } from "../../model/types";
import type { WorkbookPresentationInputVisitor, WorkbookPresentationRead } from "../types";
import type { WorkbookPublicationContext } from "./types";

/** @param context - Live workbook publication and its calculated values.
 * @param layout - Sheet metadata for this read. @param assertOpen - Session lifetime check.
 * @returns Readers of the same committed revision, with and without scheduling boundaries. */
export function readWorkbookPresentation({ state, calculation }: WorkbookPublicationContext, layout: WorkbookPresentationMetadata,
  assertOpen: () => void): WorkbookPresentationRead {
  const { revision } = layout;
  /** Ensures a paused consumer cannot resume against a later calculation or a closed store. */
  function assertCurrent(): void {
    assertOpen();
    if (revision !== state.revision) throw new WorkbookError("stale-revision", "Read the current worksheet layout before visiting its inputs.");
  }
  /** @param sheetId - Sheet that owns the raw inputs. @param visit - Consumer of the published values.
   * @returns A stored input visitor that only reads calculation results for formulas. */
  function reader(sheetId: string, visit: WorkbookPresentationInputVisitor) {
    return (row: number, column: number, input: WorkbookCell) =>
      visit(row, column, input, input.kind === "formula" ? calculation.read({ sheetId, row, column }) : undefined);
  }
  return {
    ...layout,
    /** @param sheetId - Worksheet at this revision. @param visit - Synchronous consumer of populated positions. */
    visitInputs(sheetId, visit) {
      assertCurrent();
      state.models.store.visitInputs(sheetId, reader(sheetId, visit));
    },
    /** @param sheetId - Worksheet at this revision. @param visit - Synchronous consumer of populated positions.
     * @param pause - Host scheduling between batches. @returns Completion at the same published revision. */
    async visitInputsInBatches(sheetId, visit, pause) {
      assertCurrent();
      await state.models.store.visitInputsInBatches(sheetId, reader(sheetId, visit), async () => {
        await pause();
        assertCurrent();
      });
      assertCurrent();
    }
  };
}
