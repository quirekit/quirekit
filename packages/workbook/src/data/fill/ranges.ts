import { WorkbookError } from "../../model/error";
import type { WorkbookRange } from "../../model/types";
import type { WorkbookFillDirection, WorkbookFillRanges } from "./types";

/** @param direction - Direction of the fill. @returns Whether it changes row coordinates. */
export function isVerticalWorkbookFill(direction: WorkbookFillDirection): boolean {
  return direction === "down" || direction === "up";
}

/** @param range - Complete selection containing samples and results.
 * @param direction - Direction to extend. @param sourceLength - Number of positions on the source edge.
 * @returns Separate reading and writing rectangles on the same worksheet. */
export function workbookFillRanges(range: WorkbookRange, direction: WorkbookFillDirection, sourceLength: number): WorkbookFillRanges {
  const vertical = isVerticalWorkbookFill(direction);
  const first = vertical ? "startRow" : "startColumn";
  const last = vertical ? "endRow" : "endColumn";
  if (!Number.isInteger(sourceLength) || sourceLength < 1 || sourceLength > range[last] - range[first]) {
    throw new WorkbookError("invalid-input", "填充区域必须包含样本和至少一个目标行或列。");
  }
  const forward = direction === "down" || direction === "right";
  return {
    vertical,
    source: forward ? { ...range, [last]: range[first] + sourceLength - 1 } : { ...range, [first]: range[last] - sourceLength + 1 },
    destination: forward ? { ...range, [first]: range[first] + sourceLength } : { ...range, [last]: range[last] - sourceLength }
  };
}
