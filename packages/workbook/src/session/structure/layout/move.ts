import { WorkbookError } from "../../../model/error";
import { workbookRangesOverlap } from "../../../model/range";
import type { WorkbookRange } from "../../../model/types";
import type { WorkbookWorksheetDimensions } from "../../../presentation/dimensions/types";
import { workbookOutlineGroups } from "../../../presentation/outline/model";
import type { WorkbookSheetAppearance } from "../../../presentation/types";
import { WorkbookAxisMoveConfirmationRequired, workbookRangeAxisSpan } from "../../../structure/move";
import type { WorkbookAxisMove, WorkbookAxisSpan } from "../../../structure/types";

/** @param left - First inclusive interval. @param right - Second inclusive interval. @returns Whether they share positions. */
function intersect(left: WorkbookAxisSpan, right: WorkbookAxisSpan): boolean { return left.first <= right.last && right.first <= left.last; }

/** @param appearance - Retained native layout. @param target - Destination-only span. @param axis - Whole rows or columns.
 * @returns Whether replacement removes significant format metadata from the original file. */
function hasRetainedLayout(appearance: WorkbookSheetAppearance, target: WorkbookAxisSpan, axis: WorkbookAxisMove["axis"]): boolean {
  /** @param position - Physical index from a retained style or row record. @returns Whether it would be replaced. */
  const within = (position: number) => position >= target.first && position <= target.last;
  return axis === "row"
    ? [...appearance.rows.keys()].some(within) || Object.keys(appearance.cellStyles).some(row => within(Number(row)))
    : appearance.columns.some(column => intersect(column, target))
      || Object.values(appearance.cellStyles).some(row => Object.keys(row).some(column => within(Number(column))));
}

/** @param move - Changed axis. @param bands - Entire source and target. @param dimensions - Staged authored layout.
 * @param appearance - Retained native layout at the same positions. @param replacement - Exclusive part of the target.
 * @param replace - Whether the user accepted replacement of existing format metadata. */
export function assertWorkbookAxisMoveLayout(move: WorkbookAxisMove, bands: readonly WorkbookRange[], dimensions: WorkbookWorksheetDimensions,
  appearance: WorkbookSheetAppearance | undefined, replacement: WorkbookRange, replace: boolean): void {
  const { axis } = move;
  const outline = dimensions.outline?.[axis];
  if (outline) {
    const touched = bands.map(range => workbookRangeAxisSpan(range, axis));
    for (const group of workbookOutlineGroups(outline)) {
      const withSummary = outline.summaryBefore ? { first: group.first - 1, last: group.last } : { first: group.first, last: group.last + 1 };
      if (touched.some(span => intersect(span, withSummary))) throw new WorkbookError("command-unavailable", "请先取消涉及行列的分组，再移动这些行列。");
    }
  }
  if (appearance?.tables?.some(({ range }) => bands.some(band => workbookRangesOverlap(range, band)))) {
    throw new WorkbookError("command-unavailable", "移动范围涉及原生结构化表，请在表外选择源行列和目标位置。");
  }
  if (replace) return;
  const target = workbookRangeAxisSpan(replacement, axis);
  const spans = axis === "row" ? dimensions.rows : dimensions.columns;
  if (spans.some(span => intersect(span, target)) || appearance && hasRetainedLayout(appearance, target, axis)) {
    throw new WorkbookAxisMoveConfirmationRequired();
  }
}
