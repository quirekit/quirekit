import { area, center, scenePoint } from "./geometry";
import type { Box, Camera, Item, Point, ViewAnchor } from "./types";

/** @param anchor - Scene point and zoom chosen by the user. @param midpoint - Current surface center in CSS pixels. @returns Camera preserving that point after a resize. */
export function restoreCamera(anchor: ViewAnchor, midpoint: Point): Camera {
  const { point, k } = anchor;
  return { k, x: midpoint.x - point.x * k, y: midpoint.y - point.y * k };
}

/** @param midpoint - Half the board's CSS dimensions. @returns Whether the selected-item controls flank the drawing area. */
function sideControls(midpoint: Point): boolean {
  return midpoint.x * 2 >= 500 && midpoint.y * 2 >= 174 && midpoint.y * 2 <= 300;
}

/** @param midpoint - Current surface center. @param selected - Reserve space for the contextual bar. @returns Drawing area between floating controls in local CSS pixels. */
export function workspace(midpoint: Point, selected: boolean): Box {
  const width = midpoint.x * 2,
    height = midpoint.y * 2;
  // The short landscape layout moves the contextual controls to the sides.
  if (selected && sideControls(midpoint)) return { x: 176, y: 8, width: width - 352, height: height - 16 };
  const compact = width <= 680 || height <= 520;
  const singleRow = height <= 360 && width >= 500;
  const side = compact ? 15 : 86;
  const top = compact ? (selected && !singleRow ? 118 : 64) : 76;
  const bottom = compact ? 70 : selected && width <= 980 ? 168 : 112;
  return { x: side, y: top, width: width - 2 * side, height: height - top - bottom };
}

/** @param midpoint - Canvas center. @returns Bounds for a new selection, with its rotation and resize handles outside. */
export function selectionViewport(midpoint: Point): Box {
  const view = workspace(midpoint, true);
  return { ...view, y: view.y + 33, height: Math.max(1, view.height - 38) };
}

/**
 * @param items - Entire page or a one-time selection to reveal.
 * @param midpoint - Current surface center in CSS pixels.
 * @param paper - Fixed visible crop when fitting an annotated page.
 * @param fitted - Whether to keep the whole page in view on later resizes.
 * @returns Camera for this view only.
 */
export function fitCamera(items: readonly Item[], midpoint: Point, fitted: boolean, paper?: Box): Camera {
  if (!paper && !items.length) return { x: 0, y: 0, k: 1, fitted };
  const view = fitted ? workspace(midpoint, false) : selectionViewport(midpoint),
    box = paper ?? area(items);
  const ratio = Math.min(Math.max(60, view.width) / (box.width || 1), Math.max(60, view.height) / (box.height || 1));
  const k = Math.min(1.5, Math.max(0.01, ratio));
  return { ...restoreCamera({ point: center(box), k }, center(view)), fitted };
}

/**
 * @param camera - Manual camera before resizing.
 * @param from - Former local midpoint.
 * @param to - New local midpoint.
 * @param selection - Items currently being manipulated.
 * @returns The same scene center, corrected just enough to keep a previously visible selection in reach.
 */
export function resizeCamera(camera: Camera, from: Point, to: Point, selection: readonly Item[]): Camera {
  const next = restoreCamera({ point: scenePoint(camera, from), k: camera.k }, to);
  if (!selection.length) return next;
  const bounds = area(selection),
    focus = center(bounds);
  // Preserve intentional close-ups and off-screen selections. Only a previously
  // visible object should cause the user's zoom to change during a resize.
  let complete = true;
  for (const axis of ["x", "y"] as const) {
    const pos = focus[axis] * camera.k + camera[axis];
    if (pos < 0 || pos > from[axis] * 2) return next;
    const radius = bounds[axis === "x" ? "width" : "height"] * camera.k / 2;
    if (pos < radius || pos + radius > from[axis] * 2) complete = false;
  }
  if (!complete && !camera.preferredZoom) return next;
  const view = selection.some(item => item.locked) ? workspace(to, true) : selectionViewport(to);
  if (view.width < 40 || view.height < 40) return next;
  const preferred = camera.preferredZoom ?? camera.k;
  const k = Math.min(preferred, Math.max(0.01, Math.min(view.width / (bounds.width || 1), view.height / (bounds.height || 1))));
  next.k = k;
  if (k < preferred) next.preferredZoom = preferred;
  const target = center(view);
  // A change in scale or switching to the center lane moves the focus with the controls.
  if (k !== camera.k || sideControls(to)) return { ...next, x: target.x - focus.x * k, y: target.y - focus.y * k };
  for (const axis of ["x", "y"] as const) {
    const size = axis === "x" ? "width" : "height";
    const room = Math.max(0, (view[size] - bounds[size] * k) / 2);
    const goal = target[axis] - focus[axis] * k;
    next[axis] = Math.min(goal + room, Math.max(goal - room, next[axis]));
  }
  return next;
}
