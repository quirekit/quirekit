import { type IRenderManagerService, type Scene } from "@univerjs/preset-sheets-core";
import type { WorkbookDimensionAxis } from "@quirekit/workbook";
import type { UniverGridWorkbook } from "../../types";
import { readGridHeadingPanes } from "../viewport/headings";
import type { GridHeadingBoundary } from "./types";

const tolerance = 4;
/** @param sizes - Cumulative logical ends. @param value - Requested position.
 * @param first - Inclusive start. @param end - Exclusive end. @returns First index with an end at or after the position. */
function lowerBound(sizes: readonly number[], value: number, first: number, end: number): number {
  while (first < end) {
    const middle = Math.floor((first + end) / 2);
    if (sizes[middle]! < value) first = middle + 1;
    else end = middle;
  }
  return first;
}

/** @param renders - Native renderer registry. @param grid - Active native workbook.
 * @param event - Browser pointer in the native canvas's untransformed CSS coordinate space.
 * @returns Visible heading edge nearest the pointer, with frozen and scrolling panes kept distinct. */
export function readGridHeadingBoundary(renders: IRenderManagerService, grid: UniverGridWorkbook, event: MouseEvent): GridHeadingBoundary | undefined {
  const render = renders.getRenderUnitById(grid.getId());
  const canvas = render?.engine.getCanvasElement();
  if (!render || !canvas || event.target !== canvas) return;
  const { scene } = render;
  const skeleton = grid.getActiveSheet().getSkeleton();
  if (!skeleton) return;
  const { rowHeaderWidthAndMarginLeft: left, columnHeaderHeightAndMarginTop: top } = skeleton;
  if (!left || !top) return;
  const { scaleX, scaleY } = scene.getAncestorScale();
  const { offsetX: x, offsetY: y } = event;
  const axis = x < left * scaleX && y >= top * scaleY ? "row"
    : y < top * scaleY && x >= left * scaleX ? "column" : undefined;
  if (!axis) return;
  const byRow = axis === "row";
  const { ySplit, xSplit } = skeleton.worksheet.getFreeze();
  return nearestBoundary(scene, canvas, axis, byRow ? y : x, byRow ? scaleY : scaleX, byRow ? top : left,
    byRow ? ySplit : xSplit, byRow ? skeleton.rowHeightAccumulation : skeleton.columnWidthAccumulation);
}

/** @param scene - Native header viewports. @param canvas - Event surface.
 * @param axis - Heading direction. @param coordinate - Measured position along it in canvas CSS pixels.
 * @param scale - Scene zoom along the axis. @param header - Logical space before the first heading.
 * @param frozen - Length of the fixed prefix. @param sizes - Accumulated logical ends.
 * @returns The nearest visible edge within the hit tolerance. */
function nearestBoundary(scene: Scene, canvas: HTMLCanvasElement, axis: WorkbookDimensionAxis,
  coordinate: number, scale: number, header: number, frozen: number, sizes: readonly number[]): GridHeadingBoundary | undefined {
  let hit: GridHeadingBoundary | undefined;
  let best = tolerance;
  for (const { first, end, start, trailing, scroll } of readGridHeadingPanes(scene, canvas, axis, frozen, sizes.length)) {
    if (coordinate < start - tolerance || coordinate > trailing + tolerance) continue;
    const logical = coordinate / scale + scroll - header;
    const next = lowerBound(sizes, logical, first, end);
    const previous = next > first ? lowerBound(sizes, sizes[next - 1]!, first, next) : -1;
    // Equal accumulated ends belong to the preceding visible heading when later headings are hidden.
    for (const index of [next, previous]) {
      if (index < first || index >= end) continue;
      const base = sizes[index - 1] ?? 0;
      const pixels = sizes[index]! - base;
      const edge = (sizes[index]! + header - scroll) * scale;
      if (pixels <= 0 || edge <= start || edge > trailing + 1) continue;
      const distance = Math.abs(coordinate - edge);
      if (distance > best || hit && distance === best) continue;
      best = distance;
      hit = { axis, index, edge, pixels, scale, canvas };
    }
  }
  return hit;
}
