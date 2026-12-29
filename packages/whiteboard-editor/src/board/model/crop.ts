import { whiteboardRecord } from "@quirekit/whiteboard";
import type { Box, Item } from "./types";

/**
 * Map the crop from the producer's natural dimensions to the decoded raster.
 * @param item - Exchange image.
 * @param width - Actual pixel width.
 * @param height - Actual pixel height.
 * @returns Visible source rectangle. A corrupt crop must not reveal the full asset.
 */
export function imageSource(item: Item, width: number, height: number): Box | undefined {
  const crop = item.crop;
  if (crop == null) return { x: 0, y: 0, width, height };
  if (!whiteboardRecord(crop)) return;
  const { x, y, width: w, height: h, naturalWidth: nw = width, naturalHeight: nh = height } = crop;
  if (
    typeof x !== "number" ||
    typeof y !== "number" ||
    typeof w !== "number" ||
    typeof h !== "number" ||
    typeof nw !== "number" ||
    typeof nh !== "number" ||
    ![x, y, w, h, nw, nh].every(Number.isFinite) ||
    nw <= 0 ||
    nh <= 0 ||
    w <= 0 ||
    h <= 0
  )
    return;
  const left = Math.max(0, x),
    top = Math.max(0, y),
    right = Math.min(nw, x + w),
    bottom = Math.min(nh, y + h);
  if (right <= left || bottom <= top) return;
  return {
    x: (left / nw) * width,
    y: (top / nh) * height,
    width: ((right - left) / nw) * width,
    height: ((bottom - top) / nh) * height
  };
}
