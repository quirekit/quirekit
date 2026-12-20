import { expandQuireProjectionRectUnion } from "../pagination/source-flow/union";
import { isQuireRectEmpty } from "@quirekit/renderer";
import type { QuireRect } from "@quirekit/renderer";

/**
 * Merges overlapping or adjacent rectangles in one coordinate space.
 *
 * @param rects - Rectangles to normalize.
 * @returns Sorted, non-overlapping rectangles.
 */
export function mergeQuireTouchingRects(
  rects: readonly QuireRect[]
): readonly QuireRect[] {
  const sortedRects = [...rects]
    .filter((rect) => !isQuireRectEmpty(rect))
    .sort((first, second) => first.y - second.y || first.x - second.x);
  const mergedRects: QuireRect[] = [];

  for (const rect of sortedRects) {
    addMergedRect(mergedRects, rect);
  }

  return mergedRects.sort((first, second) => first.y - second.y || first.x - second.x);
}

/**
 * Adds a rectangle to a merged rectangle list.
 *
 * @param mergedRects - Mutable list of already merged rectangles.
 * @param rect - Rectangle to add.
 */
function addMergedRect(mergedRects: QuireRect[], rect: QuireRect): void {
  let nextRect = rect;
  let merged = true;

  while (merged) {
    merged = false;

    for (let index = 0; index < mergedRects.length; index += 1) {
      const existingRect = mergedRects[index]!;

      if (!doQuireRectsTouchOrOverlap(existingRect, nextRect)) {
        continue;
      }

      nextRect = expandQuireProjectionRectUnion(existingRect, nextRect);
      mergedRects.splice(index, 1);
      merged = true;
      break;
    }
  }

  mergedRects.push(nextRect);
}

/**
 * Checks whether two rectangles overlap or touch at an edge.
 *
 * @param first - First rectangle to compare.
 * @param second - Second rectangle to compare.
 * @returns Whether the rectangles should be merged.
 */
function doQuireRectsTouchOrOverlap(first: QuireRect, second: QuireRect): boolean {
  return (
    first.x <= second.x + second.width &&
    second.x <= first.x + first.width &&
    first.y <= second.y + second.height &&
    second.y <= first.y + first.height
  );
}
