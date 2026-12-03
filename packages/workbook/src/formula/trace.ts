import { WorkbookError } from "../model/error";
import { formatWorkbookRange, validateWorkbookRange, workbookRangeSize } from "../model/range";
import type { WorkbookRange } from "../model/types";
import type { openWorkbookPublication } from "../session/publication/runtime";
import type { WorkbookFormulaTraceDirection, WorkbookFormulaTraceOptions, WorkbookFormulaTracePage } from "./types";

/** @param a - First rectangle. @param b - Second rectangle. @returns Row-major order within one sheet. */
function compareCoordinates(a: WorkbookRange, b: WorkbookRange): number {
  return a.startRow - b.startRow || a.startColumn - b.startColumn || a.endRow - b.endRow || a.endColumn - b.endColumn;
}

/** @param workbook - Current workbook and its calculation projection. @param assertCurrent - Guard for the owning read view.
 * @returns Direct formula trace queries with one reusable result for pagination. */
export function createWorkbookFormulaTrace(
  workbook: Awaited<ReturnType<typeof openWorkbookPublication>>, assertCurrent: () => void
) {
  let cached: { revision: number; target: WorkbookRange; direction: WorkbookFormulaTraceDirection; ranges: readonly WorkbookRange[] } | undefined;

  /** @param revision - Revision captured at query start. */
  function assertRevision(revision: number): void {
    assertCurrent();
    if (workbook.revision !== revision) {
      throw new WorkbookError("stale-revision", "The workbook changed. Start a new trace at the current revision.");
    }
  }

  /** @param target - Requested range. @param options - Direction, revision, and page.
   * @returns A bounded result for the captured calculation checkpoint. */
  return async function traceFormula(target: WorkbookRange, options: WorkbookFormulaTraceOptions): Promise<WorkbookFormulaTracePage> {
    const { direction, offset = 0, limit = 20, revision = workbook.revision } = options;
    const scope = Object.freeze({ ...target });
    assertRevision(revision);
    validateWorkbookRange(scope);
    workbook.store.sheetName(scope.sheetId);
    if (direction !== "precedents" && direction !== "dependents"
      || direction === "precedents" && workbookRangeSize(scope) !== 1) {
      throw new WorkbookError("invalid-input", "Trace precedents from one formula cell or dependents from a cell or rectangular range.");
    }
    if (!Number.isSafeInteger(offset) || offset < 0 || !Number.isInteger(limit) || limit < 1 || limit > 50) {
      throw new WorkbookError("invalid-input", "Use a nonnegative offset and a page of 1 to 50 formula relationships.");
    }

    let ranges: readonly WorkbookRange[];
    if (cached?.revision === revision && cached.direction === direction && cached.target.sheetId === scope.sheetId
      && compareCoordinates(cached.target, scope) === 0) {
      ranges = cached.ranges;
    } else {
      // The engine provides ranges, so entire-column dependencies stay constant-size.
      const direct = await workbook.calculation.traceFormula(scope, direction).finally(() => assertRevision(revision));
      const sheetOrder = new Map(workbook.store.worksheetList().map(({ id }, index) => [id, index]));
      const distinct = new Map<string, WorkbookRange>();
      for (const range of direct) {
        const order = sheetOrder.get(range.sheetId);
        if (order !== undefined) distinct.set(`${order}:${formatWorkbookRange(range)}`, Object.freeze({ ...range }));
      }
      ranges = [...distinct.values()].sort((a, b) => sheetOrder.get(a.sheetId)! - sheetOrder.get(b.sheetId)! || compareCoordinates(a, b));
      cached = { revision, target: scope, direction, ranges };
    }
    const page = Object.freeze(ranges.slice(offset, offset + limit));
    const following = offset + page.length;
    return Object.freeze({ revision, target: scope, direction, count: ranges.length, ranges: page,
      nextOffset: following < ranges.length ? following : null });
  };
}
